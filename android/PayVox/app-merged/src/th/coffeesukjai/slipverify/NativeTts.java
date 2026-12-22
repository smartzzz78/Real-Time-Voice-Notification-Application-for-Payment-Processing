package th.coffeesukjai.slipverify;

import android.content.Context;
import android.speech.tts.TextToSpeech;

import java.util.Locale;

/**
 * เสียงพูดของเครื่อง (Android TextToSpeech) ใช้แทน speechSynthesis ของเว็บ
 * เพราะ WebView หลายรุ่นไม่มีเสียงไทยให้เว็บใช้
 */
public final class NativeTts {
    private NativeTts() {}

    private static TextToSpeech tts;
    private static boolean ready;
    private static boolean thaiAvailable;
    private static String pendingText;
    private static float pendingRate = 1.0f;
    private static float pendingPitch = 1.05f;

    public static void init(Context ctx) {
        if (tts != null) return;
        final Context app = ctx.getApplicationContext();
        tts = new TextToSpeech(app, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                ready = (status == TextToSpeech.SUCCESS);
                if (!ready || tts == null) return;
                int r = tts.setLanguage(new Locale("th", "TH"));
                thaiAvailable = (r != TextToSpeech.LANG_MISSING_DATA
                        && r != TextToSpeech.LANG_NOT_SUPPORTED);

                // ถ้ามีข้อความค้างรอ (ประกาศเงินเข้ามาก่อน TTS พร้อม) ให้พูดตอนนี้
                if (pendingText != null) {
                    String t = pendingText;
                    float rate = pendingRate;
                    float pitch = pendingPitch;
                    pendingText = null;
                    speak(t, rate, pitch);
                }
            }
        });
    }

    public static void speak(String text, float rate, float pitch) {
        if (text == null || text.length() == 0) return;
        if (!ready || tts == null) {
            // เก็บไว้พูดต่อเมื่อ TTS พร้อม (เช่น เพิ่งเปิดเครื่อง)
            pendingText = text;
            pendingRate = rate;
            pendingPitch = pitch;
            return;
        }
        try {
            tts.setSpeechRate(rate > 0.1f && rate < 3f ? rate : 1.0f);
            tts.setPitch(pitch > 0.1f && pitch < 3f ? pitch : 1.05f);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "money-in");
        } catch (Throwable ignored) {
            // ถ้าพูดไม่ได้ก็ไม่ทำให้แอปพัง (เสียง AI ยังทำงาน)
        }
    }

    public static void cancel() {
        if (tts == null) return;
        try { tts.stop(); } catch (Throwable ignored) { /* ไม่เป็นไร */ }
    }

    public static boolean hasThaiVoice() {
        return ready && thaiAvailable;
    }

    public static void shutdown() {
        if (tts == null) return;
        try { tts.stop(); tts.shutdown(); } catch (Throwable ignored) { /* ไม่เป็นไร */ }
        tts = null;
        ready = false;
        thaiAvailable = false;
    }
}
