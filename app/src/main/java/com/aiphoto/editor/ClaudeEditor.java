package com.aiphoto.editor;

import android.graphics.Bitmap;
import android.util.Base64;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.models.beta.AnthropicBeta;
import com.anthropic.models.beta.messages.BetaBase64ImageSource;
import com.anthropic.models.beta.messages.BetaContentBlock;
import com.anthropic.models.beta.messages.BetaContentBlockParam;
import com.anthropic.models.beta.messages.BetaImageBlockParam;
import com.anthropic.models.beta.messages.BetaJsonOutputFormat;
import com.anthropic.models.beta.messages.BetaMessage;
import com.anthropic.models.beta.messages.BetaOutputConfig;
import com.anthropic.models.beta.messages.BetaTextBlockParam;
import com.anthropic.models.beta.messages.MessageCreateParams;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Sends the user's free-form command (plus a small preview of the photo) to Claude,
 * which answers with a structured list of edit operations that are then applied on-device.
 */
public final class ClaudeEditor {

    public static final String MODEL = "claude-opus-5-5";

    public static final class Result {
        public final List<EditOp> ops;
        public final String reply;

        Result(List<EditOp> ops, String reply) {
            this.ops = ops;
            this.reply = reply;
        }
    }

    private static final String SYSTEM_PROMPT =
            "You are the brain of a mobile photo editor. The user writes a command in Bengali, English "
            + "or a mix (Banglish). You see a small preview of the current photo. Translate the command "
            + "into a short ordered list of edit operations the app can run.\n\n"
            + "Operations and the meaning of `value`:\n"
            + "- brightness, contrast, saturation, warmth, exposure: -100..100 (negative = less / darker / cooler)\n"
            + "- blur: 1..100 strength; sharpen: 1..100 strength; vignette: 1..100 strength\n"
            + "- rotate: degrees clockwise (negative = counter-clockwise)\n"
            + "- grayscale, sepia, invert, flip_horizontal, flip_vertical, crop_square, auto_enhance, vintage, "
            + "undo, reset: value is ignored, use 0\n\n"
            + "Look at the photo to choose sensible amounts: for vague requests such as \"make it look "
            + "professional\" or \"ছবিটা সুন্দর করো\", pick the few adjustments this particular photo needs "
            + "(typical amounts 10-40). Do not stack conflicting operations. If the request asks for "
            + "something these operations cannot do (for example removing a person or changing the "
            + "background), return no operations and explain that briefly.\n"
            + "`reply` is one short, friendly sentence in the same language the user wrote in, saying what "
            + "you did.";

    private final AnthropicClient client;

    public ClaudeEditor(String apiKey) {
        client = AnthropicOkHttpClient.builder().apiKey(apiKey).build();
    }

    public Result interpret(String command, Bitmap preview) throws Exception {
        MessageCreateParams params = MessageCreateParams.builder()
                .model(MODEL)
                .maxTokens(16000L)
                .system(SYSTEM_PROMPT)
                .outputConfig(BetaOutputConfig.builder()
                        .effort(BetaOutputConfig.Effort.LOW)
                        .format(BetaJsonOutputFormat.builder().schema(schema()).build())
                        .build())
                // Server-side fallback if the main model declines a request.
                .fallbacksDefault()
                .addBeta(AnthropicBeta.SERVER_SIDE_FALLBACK_2026_07_01)
                .addUserMessageOfContentBlockParams(Arrays.asList(
                        BetaContentBlockParam.ofImage(BetaImageBlockParam.builder()
                                .source(BetaBase64ImageSource.builder()
                                        .mediaType(BetaBase64ImageSource.MediaType.IMAGE_JPEG)
                                        .data(toJpegBase64(preview))
                                        .build())
                                .build()),
                        BetaContentBlockParam.ofText(BetaTextBlockParam.builder()
                                .text("Command: " + command)
                                .build())))
                .build();

        BetaMessage response = client.beta().messages().create(params);

        String stop = response.stopReason().map(Object::toString).orElse("");
        if (stop.equals("refusal")) {
            return new Result(new ArrayList<>(), "দুঃখিত, এই অনুরোধটি করা যাচ্ছে না।");
        }

        StringBuilder text = new StringBuilder();
        for (BetaContentBlock block : response.content()) {
            block.text().ifPresent(t -> text.append(t.text()));
        }
        if (text.length() == 0) throw new IllegalStateException("Empty response (" + stop + ")");

        JSONObject json = new JSONObject(text.toString());
        List<EditOp> ops = new ArrayList<>();
        JSONArray arr = json.optJSONArray("operations");
        if (arr != null) {
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                String type = o.optString("type");
                if (EditOp.isKnown(type)) ops.add(new EditOp(type, (float) o.optDouble("value", 0)));
            }
        }
        return new Result(ops, json.optString("reply", ""));
    }

    private static BetaJsonOutputFormat.Schema schema() {
        Map<String, Object> op = Map.of(
                "type", "object",
                "properties", Map.of(
                        "type", Map.of("type", "string", "enum", Arrays.asList(EditOp.TYPES)),
                        "value", Map.of("type", "number")),
                "required", List.of("type", "value"),
                "additionalProperties", false);
        return BetaJsonOutputFormat.Schema.builder()
                .putAdditionalProperty("type", JsonValue.from("object"))
                .putAdditionalProperty("properties", JsonValue.from(Map.of(
                        "operations", Map.of("type", "array", "items", op),
                        "reply", Map.of("type", "string"))))
                .putAdditionalProperty("required", JsonValue.from(List.of("operations", "reply")))
                .putAdditionalProperty("additionalProperties", JsonValue.from(false))
                .build();
    }

    private static String toJpegBase64(Bitmap src) {
        int max = 768;
        float s = Math.min(1f, (float) max / Math.max(src.getWidth(), src.getHeight()));
        Bitmap small = s < 1f
                ? Bitmap.createScaledBitmap(src, Math.round(src.getWidth() * s), Math.round(src.getHeight() * s), true)
                : src;
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        small.compress(Bitmap.CompressFormat.JPEG, 80, bos);
        if (small != src) small.recycle();
        return Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
    }
}
