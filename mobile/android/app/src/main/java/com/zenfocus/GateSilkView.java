package com.zenfocus;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.RuntimeShader;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.View;

import androidx.annotation.RequiresApi;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * The moving satin behind the gate. The first frame is always a picture, so covering the
 * locked app never waits for the shader. Before Android 13 the picture drifts instead.
 */
class GateSilkView extends View {

    /** Drawn at a third of the size and scaled up by the parent: the folds are soft, and it's far cheaper. */
    static final int DOWNSCALE = 3;
    /** Holds still while the words move in, when the app underneath is busy starting too. */
    private static final long HOLD_MS = 700;

    private final Bitmap still;
    private final Paint stillPaint = new Paint(Paint.FILTER_BITMAP_FLAG);
    private final Paint shaderPaint = new Paint();
    private Object shader; // RuntimeShader, which older versions can't load
    private long startedAt = 0;
    private boolean moving = true;

    GateSilkView(Context context) {
        super(context);
        still = BitmapFactory.decodeResource(getResources(), R.drawable.gate_silk);
        setLayerType(LAYER_TYPE_HARDWARE, null);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) loadShader();
    }

    /** @param filter turns the red satin into another color; null leaves it red */
    void setColor(ColorFilter filter) {
        stillPaint.setColorFilter(filter);
        shaderPaint.setColorFilter(filter);
        invalidate();
    }

    /** Starts again from the still frame. */
    void restart() {
        startedAt = 0;
        moving = Settings.Global.getFloat(getContext().getContentResolver(),
                Settings.Global.ANIMATOR_DURATION_SCALE, 1f) > 0;
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        long now = SystemClock.uptimeMillis();
        boolean firstFrame = startedAt == 0;
        if (firstFrame) startedAt = now;
        float seconds = Math.max(0, now - startedAt - HOLD_MS) / 1000f;

        if (seconds > 0 && moving && shader != null
                && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            drawShader(canvas, seconds);
        } else {
            drawStill(canvas, moving ? seconds : 0);
        }
        if (firstFrame && moving) postInvalidateDelayed(HOLD_MS);
        else if (moving) postInvalidateOnAnimation();
    }

    private void drawStill(Canvas canvas, float seconds) {
        if (still == null) return;
        float zoom = 1f + 0.06f * (1f - (float) Math.cos(seconds * 0.25f));
        float scale = Math.max((float) getWidth() / still.getWidth(),
                (float) getHeight() / still.getHeight());
        canvas.save();
        canvas.scale(scale * zoom, scale * zoom);
        canvas.drawBitmap(still, 0, 0, stillPaint);
        canvas.restore();
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private void loadShader() {
        try (InputStream in = getResources().openRawResource(R.raw.gate_silk)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            shader = new RuntimeShader(out.toString("UTF-8"));
        } catch (IOException | RuntimeException e) {
            Log.e("MonkGate", "no moving background", e); // the picture is used instead
        }
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private void drawShader(Canvas canvas, float seconds) {
        RuntimeShader silk = (RuntimeShader) shader;
        silk.setFloatUniform("width", getWidth());
        silk.setFloatUniform("time", seconds);
        shaderPaint.setShader(silk);
        canvas.drawPaint(shaderPaint);
    }
}
