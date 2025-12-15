package com.antigravity.sbbpayment;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "OCR")
public class OCRPlugin extends Plugin {

    // Static buffer for Shared Intent
    public static String pendingSharedImageBase64 = null;

    @PluginMethod
    public void detectText(PluginCall call) {
        String base64Image = call.getString("image");
        if (base64Image == null && pendingSharedImageBase64 != null) {
            // Optional: Helper to use pending if none provided?
            // No, let's keep explicit checkSharedImage separate.
        }

        if (base64Image == null || base64Image.isEmpty()) {
            call.reject("No image provided");
            return;
        }

        try {
            processBase64(call, base64Image);
        } catch (Exception e) {
            call.reject("Error processing image", e);
        }
    }

    @PluginMethod
    public void checkSharedImage(PluginCall call) {
        if (pendingSharedImageBase64 != null) {
            JSObject ret = new JSObject();
            ret.put("base64", pendingSharedImageBase64);
            pendingSharedImageBase64 = null;
            call.resolve(ret);
        } else {
            call.resolve();
        }
    }
    
    private void processBase64(PluginCall call, String base64Image) {



        try {
            // Decode Base64
            byte[] decodedString = Base64.decode(base64Image, Base64.DEFAULT);
            Bitmap bitmap = BitmapFactory.decodeByteArray(decodedString, 0, decodedString.length);

            if (bitmap == null) {
                call.reject("Failed to decode image");
                return;
            }

            // Run ML Kit
            TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
                    .process(InputImage.fromBitmap(bitmap, 0))
                    .addOnSuccessListener(visionText -> {
                        String rawText = visionText.getText();
                        String amount = parseAmount(rawText);
                        String transactionId = parseTransactionId(rawText);

                        JSObject ret = new JSObject();
                        ret.put("rawText", rawText);
                        ret.put("amount", amount);
                        ret.put("transactionId", transactionId);
                        call.resolve(ret);
                    })
                    .addOnFailureListener(e -> call.reject("OCR Failed", e));

        } catch (Exception e) {
            call.reject("Error processing image", e);
        }
    }

    private String parseAmount(String text) {
        // 1. Look for Amounts with Rupee Symbol explicitly (High Confidence)
        // Matches ₹ 500, ₹500, ₹ 1,200.50
        Pattern prioPattern = Pattern.compile("₹\\s*([\\d,]+\\.?\\d*)", Pattern.CASE_INSENSITIVE);
        Matcher prioMatcher = prioPattern.matcher(text);
        if (prioMatcher.find()) {
             return prioMatcher.group(1).replace(",", "");
        }

        // 2. Fallback: Look for numbers, but be careful.
        // This is risky as it might catch dates. Only use if absolutely necessary or improve regex.
        // For now, let's stick to strict Rupee matching for safety, 
        // OR look for "Paid" followed by number?
        Pattern secondaryPattern = Pattern.compile("Paid\\s*([\\d,]+\\.?\\d*)", Pattern.CASE_INSENSITIVE);
        Matcher secMatcher = secondaryPattern.matcher(text);
        if (secMatcher.find()) {
            return secMatcher.group(1).replace(",", "");
        }

        return null;
    }

    private String parseTransactionId(String text) {
        // Regex for UPI Ref No or Transaction ID
        // Added CASE_INSENSITIVE
        // Expanded to include 'Google transaction ID' as seen in screenshots
        Pattern pattern = Pattern.compile("(UPI Ref\\.? No\\.|UPI Transaction ID|Ref No\\.|Google transaction ID)\\s*[:\\-]?\\s*([\\w\\d]+)", Pattern.CASE_INSENSITIVE);
        Matcher matcher = pattern.matcher(text);
        if (matcher.find()) {
            // Group 2 captures the ID
            return matcher.group(2);
        }
        return null;
    }
}
