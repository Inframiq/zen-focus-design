package com.zenfocus;

import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.ColorMatrixColorFilter;

import java.util.HashMap;
import java.util.Map;

/** Each app's own satin. The picture and the shader are red; a filter gives them these colors. */
final class GateColors {

    /** The satin as drawn, also for an app without its own colors. */
    private static final GateColors RED = new GateColors(0xD80A14, 0);

    private static final Map<String, GateColors> BY_ID = new HashMap<>();

    static {
        // YouTube is red
        BY_ID.put("instagram", new GateColors(0xD1177F, 0xFFB45E));
        BY_ID.put("facebook", new GateColors(0x0F4FE6, 0xB0DCFF));
        BY_ID.put("snapchat", new GateColors(0xF0B400, 0xFFFFC0));
        BY_ID.put("tiktok", new GateColors(0x0A8C96, 0xFF8CB4));
        BY_ID.put("twitter", new GateColors(0x6B7380, 0xFFFFFF));
        BY_ID.put("reddit", new GateColors(0xFF4D05, 0xFFDC9C));
        BY_ID.put("threads", new GateColors(0x80756F, 0xFFFFFF));
        BY_ID.put("linkedin", new GateColors(0x0568B8, 0xA6F2FF));
        BY_ID.put("pinterest", new GateColors(0xC8052A, 0xFFB4B4));
        BY_ID.put("discord", new GateColors(0x565CF2, 0xD9CCFF));
        BY_ID.put("telegram", new GateColors(0x1A94DB, 0xCCFFFF));
        BY_ID.put("messenger", new GateColors(0x6633FA, 0xFF8CCC));
        BY_ID.put("sharechat", new GateColors(0xF26B14, 0xFFE69C));
        BY_ID.put("moj", new GateColors(0xF59E0D, 0xFF9CB4));
        BY_ID.put("josh", new GateColors(0xE6265A, 0xFFC880));
        BY_ID.put("twitch", new GateColors(0x873DFA, 0xE6CCFF));
        BY_ID.put("tumblr", new GateColors(0x2A4A80, 0xB2D9FF));
        BY_ID.put("quora", new GateColors(0xB31F14, 0xFFC8A0));
        BY_ID.put("bereal", new GateColors(0x5A5A60, 0xFFFFFF));
        BY_ID.put("bluesky", new GateColors(0x0A7AFF, 0xC0F0FF));
        BY_ID.put("mastodon", new GateColors(0x5C4DF2, 0xC8E0FF));
        BY_ID.put("wechat", new GateColors(0x0DB34D, 0xF0FFB0));
        BY_ID.put("vk", new GateColors(0x006BF2, 0xC0D8FF));
    }

    private final int cloth;
    private final int shine;

    /** @param shine the color of the bright edges of the folds */
    private GateColors(int cloth, int shine) {
        this.cloth = cloth;
        this.shine = shine;
    }

    static GateColors of(String pkg) {
        GateColors colors = BY_ID.get(SocialApps.idOf(pkg));
        return colors == null ? RED : colors;
    }

    /** Recolors the red satin: its red is the cloth, its green only appears in the shine. */
    ColorFilter filter() {
        if (this == RED) return null;
        float[] matrix = new float[20];
        for (int row = 0; row < 3; row++) {
            int shift = 16 - 8 * row;
            float from = (cloth >> shift & 0xFF) / 255f;
            float to = (shine >> shift & 0xFF) / 255f;
            matrix[row * 5] = from;
            matrix[row * 5 + 1] = to - from;
        }
        matrix[18] = 1; // alpha
        return new ColorMatrixColorFilter(matrix);
    }

    /** Nearly black, with a hint of the cloth. */
    int ink() {
        return shade(0.12f);
    }

    /** The cloth, darkened to this share of its brightness. */
    int shade(float share) {
        return Color.rgb(Math.round((cloth >> 16 & 0xFF) * share),
                Math.round((cloth >> 8 & 0xFF) * share),
                Math.round((cloth & 0xFF) * share));
    }
}
