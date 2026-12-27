package com.zenfocus;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.provider.Settings;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.animation.PathInterpolator;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.res.ResourcesCompat;

import java.util.Locale;

/** What the gate looks like: moving satin, the app's name, the time left and one way out. */
class MonkGateView extends FrameLayout {

    /** Below this height, such as a phone on its side, the headline takes one line. */
    private static final int COMPACT_HEIGHT_DP = 480;

    private static final int MAX_BUTTON_WIDTH_DP = 400;

    private final GateSilkView silk;
    private final GradientDrawable shadeFill = new GradientDrawable();
    private final RippleDrawable leaveFill;
    private final LinearLayout content;
    private final TextView headline;
    private final TextView timeLeft;
    private final Button leave;
    private final Runnable tick = this::updateTimeLeft;

    private GateColors colors;
    private String appName = "";
    private long endsAtMs = 0;
    private boolean compact = false;

    MonkGateView(Context context, Runnable onLeave) {
        super(context);

        silk = new GateSilkView(context);
        silk.setPivotX(0);
        silk.setPivotY(0);
        silk.setScaleX(GateSilkView.DOWNSCALE);
        silk.setScaleY(GateSilkView.DOWNSCALE);
        addView(silk);

        // Darkens the lower part so the words stay readable over bright folds
        View shade = new View(context);
        shadeFill.setOrientation(GradientDrawable.Orientation.TOP_BOTTOM);
        shade.setBackground(shadeFill);
        addView(shade, new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));

        Typeface regular = ResourcesCompat.getFont(context, R.font.hanken_grotesk_regular);
        Typeface semibold = ResourcesCompat.getFont(context, R.font.hanken_grotesk_semibold);

        headline = new TextView(context);
        headline.setTypeface(semibold);
        headline.setTextColor(Color.WHITE);
        headline.setLetterSpacing(-0.035f);
        headline.setLineSpacing(0, 0.8f);
        headline.setIncludeFontPadding(false);

        timeLeft = new TextView(context);
        timeLeft.setTypeface(regular);
        timeLeft.setTextColor(0xD1FFFFFF);
        timeLeft.setTextSize(17);
        timeLeft.setFontFeatureSettings("tnum"); // digits don't shuffle as they change

        leave = new Button(context);
        leave.setTypeface(semibold);
        leave.setTextSize(17);
        leave.setAllCaps(false);
        leave.setStateListAnimator(null);
        leave.setMinHeight(dp(60));
        GradientDrawable pill = new GradientDrawable();
        pill.setColor(Color.WHITE);
        pill.setCornerRadius(dp(30));
        leaveFill = new RippleDrawable(ColorStateList.valueOf(Color.TRANSPARENT), pill, null);
        leave.setBackground(leaveFill);
        leave.setOnClickListener(v -> onLeave.run());

        content = new LinearLayout(context);
        content.setOrientation(LinearLayout.VERTICAL);
        content.addView(headline);
        content.addView(timeLeft);
        content.addView(leave, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        addView(content, new LayoutParams(
                LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));
        applySize();
    }

    /** @param endsAtMs when the lock ends, or 0 if it has no set end */
    void setLock(String appName, long endsAtMs, GateColors colors) {
        applyColors(colors);
        this.appName = appName;
        this.endsAtMs = endsAtMs;
        applyHeadline();
        leave.setText("Leave " + appName);
        updateTimeLeft();
    }

    private void applyColors(GateColors colors) {
        if (colors == this.colors) return;
        this.colors = colors;
        setBackgroundColor(colors.ink());
        silk.setColor(colors.filter());
        int dark = colors.shade(0.07f) & 0xFFFFFF;
        shadeFill.setColors(new int[]{
                dark, dark, 0x8C000000 | dark, 0xE0000000 | dark, 0xF2000000 | dark});
        leave.setTextColor(colors.ink());
        leaveFill.setColor(ColorStateList.valueOf(0x29000000 | colors.shade(1) & 0xFFFFFF));
    }

    /** Call as the gate goes up. The background is there at once; only the words move in. */
    void playEntrance() {
        silk.restart();
        boolean animate = Settings.Global.getFloat(getContext().getContentResolver(),
                Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0;
        View[] parts = {headline, timeLeft, leave};
        for (int i = 0; i < parts.length; i++) {
            View part = parts[i];
            part.animate().cancel();
            part.setAlpha(animate ? 0f : 1f);
            part.setTranslationY(animate ? dp(28) : 0);
            if (!animate) continue;
            part.animate().alpha(1f).translationY(0)
                    .setStartDelay(60 + 70L * i).setDuration(520)
                    .setInterpolator(new PathInterpolator(0.16f, 1f, 0.3f, 1f));
        }
    }

    private void updateTimeLeft() {
        removeCallbacks(tick);
        if (endsAtMs <= 0) {
            timeLeft.setText("Locked until you end it");
            return;
        }
        long leftMs = Math.max(0, endsAtMs - System.currentTimeMillis());
        long s = (leftMs + 999) / 1000;
        String clock = s >= 3600
                ? String.format(Locale.US, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60)
                : String.format(Locale.US, "%d:%02d", s / 60, s % 60);
        SpannableStringBuilder text = new SpannableStringBuilder(clock);
        text.setSpan(new ForegroundColorSpan(Color.WHITE), 0, clock.length(),
                Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        text.append(" until it unlocks");
        timeLeft.setText(text);
        if (leftMs > 0 && isAttachedToWindow()) postDelayed(tick, (leftMs - 1) % 1000 + 1);
    }

    private void applyHeadline() {
        headline.setText(appName + (compact ? " " : "\n") + "can wait.");
    }

    private void applySize() {
        // Sized in dp: at 60 it is already large, and a bigger font setting would break the name
        headline.setTextSize(TypedValue.COMPLEX_UNIT_DIP, compact ? 40 : 60);
        timeLeft.setPadding(0, dp(compact ? 10 : 18), 0, dp(compact ? 20 : 32));
        applyHeadline();
    }

    @Override
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        updateTimeLeft();
    }

    @Override
    protected void onDetachedFromWindow() {
        removeCallbacks(tick);
        super.onDetachedFromWindow();
    }

    @Override
    protected void onMeasure(int widthSpec, int heightSpec) {
        int width = MeasureSpec.getSize(widthSpec);
        int height = MeasureSpec.getSize(heightSpec);
        boolean nowCompact = height < dp(COMPACT_HEIGHT_DP);
        if (nowCompact != compact) {
            compact = nowCompact;
            applySize();
        }
        int room = width - content.getPaddingLeft() - content.getPaddingRight();
        leave.getLayoutParams().width = Math.max(0, Math.min(room, dp(MAX_BUTTON_WIDTH_DP)));

        LayoutParams size = (LayoutParams) silk.getLayoutParams();
        size.width = (width + GateSilkView.DOWNSCALE - 1) / GateSilkView.DOWNSCALE;
        size.height = (height + GateSilkView.DOWNSCALE - 1) / GateSilkView.DOWNSCALE;
        super.onMeasure(widthSpec, heightSpec);
    }

    @Override
    @SuppressWarnings("deprecation")
    public WindowInsets onApplyWindowInsets(WindowInsets insets) {
        int left, right, bottom;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            android.graphics.Insets bars = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            left = bars.left;
            right = bars.right;
            bottom = bars.bottom;
        } else {
            left = insets.getSystemWindowInsetLeft();
            right = insets.getSystemWindowInsetRight();
            bottom = insets.getSystemWindowInsetBottom();
        }
        content.setPadding(dp(28) + left, 0, dp(28) + right, dp(28) + bottom);
        return insets;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
