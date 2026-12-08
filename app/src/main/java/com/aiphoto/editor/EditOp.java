package com.aiphoto.editor;

/** One edit step, e.g. ("brightness", 30). */
public final class EditOp {
    public static final String[] TYPES = {
            "brightness", "contrast", "saturation", "warmth", "exposure",
            "grayscale", "sepia", "invert", "blur", "sharpen",
            "rotate", "flip_horizontal", "flip_vertical", "crop_square",
            "vignette", "auto_enhance", "vintage", "undo", "reset"
    };

    public final String type;
    public final float value;

    public EditOp(String type, float value) {
        this.type = type;
        this.value = value;
    }

    public static boolean isKnown(String type) {
        for (String t : TYPES) if (t.equals(type)) return true;
        return false;
    }

    @Override
    public String toString() {
        return type + (value != 0 ? " " + Math.round(value) : "");
    }
}
