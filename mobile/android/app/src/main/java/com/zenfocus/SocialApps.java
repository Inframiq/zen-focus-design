package com.zenfocus;

import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * The social apps Focus Lock and Screen Guard can offer. Their names are in src/lib/app-names.ts.
 *
 * A fixed list: Android's own "social" category also holds phone, SMS and email apps, which must
 * never be blocked. WhatsApp is left out for the same reason: a lock would cover its calls.
 */
final class SocialApps {

    private static final int ICON_PX = 96;

    /** App id → its package names, as some apps have a Lite or regional version. */
    private static final Map<String, String[]> PACKAGES = new LinkedHashMap<>();

    static {
        add("instagram", "com.instagram.android", "com.instagram.lite");
        add("youtube", "com.google.android.youtube");
        add("facebook", "com.facebook.katana", "com.facebook.lite");
        add("snapchat", "com.snapchat.android");
        add("tiktok", "com.zhiliaoapp.musically", "com.ss.android.ugc.trill", "com.zhiliaoapp.musically.go");
        add("twitter", "com.twitter.android", "com.twitter.android.lite");
        add("reddit", "com.reddit.frontpage");
        add("threads", "com.instagram.barcelona");
        add("linkedin", "com.linkedin.android", "com.linkedin.android.lite");
        add("pinterest", "com.pinterest");
        add("discord", "com.discord");
        add("telegram", "org.telegram.messenger", "org.telegram.messenger.web");
        add("messenger", "com.facebook.orca", "com.facebook.mlite");
        add("sharechat", "in.mohalla.sharechat");
        add("moj", "in.mohalla.video");
        add("josh", "com.eterno.shortvideos");
        add("twitch", "tv.twitch.android.app");
        add("tumblr", "com.tumblr");
        add("quora", "com.quora.android");
        add("bereal", "com.bereal.ft");
        add("bluesky", "xyz.blueskyweb.app");
        add("mastodon", "org.joinmastodon.android");
        add("wechat", "com.tencent.mm");
        add("vk", "com.vkontakte.android");
    }

    private SocialApps() {}

    private static void add(String id, String... packages) {
        PACKAGES.put(id, packages);
    }

    static Set<String> ids() {
        return Collections.unmodifiableSet(PACKAGES.keySet());
    }

    /** Every package of an app. Empty for an unknown id. */
    static String[] packagesOf(String id) {
        String[] packages = PACKAGES.get(id);
        return packages == null ? new String[0] : packages;
    }

    /** The app a package belongs to, or null. */
    static String idOf(String pkg) {
        for (Map.Entry<String, String[]> app : PACKAGES.entrySet()) {
            if (Arrays.asList(app.getValue()).contains(pkg)) return app.getKey();
        }
        return null;
    }

    /** The app's package on this phone, or null if it isn't installed or is turned off. */
    static String installedPackage(Context context, String id) {
        PackageManager pm = context.getPackageManager();
        for (String pkg : packagesOf(id)) {
            if (pm.getLaunchIntentForPackage(pkg) != null) return pkg;
        }
        return null;
    }

    /** The app's icon as a data URI, or null if it can't be read. */
    static String icon(Context context, String pkg) {
        try {
            Drawable drawable = context.getPackageManager().getApplicationIcon(pkg);
            Bitmap bitmap = Bitmap.createBitmap(ICON_PX, ICON_PX, Bitmap.Config.ARGB_8888);
            drawable.setBounds(0, 0, ICON_PX, ICON_PX);
            drawable.draw(new Canvas(bitmap));
            ByteArrayOutputStream png = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, png);
            bitmap.recycle();
            return "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP);
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            return null;
        }
    }
}
