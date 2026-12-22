package th.coffeesukjai.slipverify;

import android.content.Context;
import android.webkit.JavascriptInterface;

/** สะพานให้เว็บเรียกเสียงพูดของเครื่องผ่าน window.AndroidVoice */
public class VoiceBridge {

    private final Context ctx;

    public VoiceBridge(Context context) {
        this.ctx = context.getApplicationContext();
    }

    @JavascriptInterface
    public void speak(String text, double rate, double pitch) {
        NativeTts.speak(text, (float) rate, (float) pitch);
    }

    @JavascriptInterface
    public void cancel() {
        NativeTts.cancel();
    }

    @JavascriptInterface
    public boolean hasThaiVoice() {
        return NativeTts.hasThaiVoice();
    }

    @JavascriptInterface
    public boolean isReady() {
        return NativeTts.hasThaiVoice();
    }

    /**
     * true = ตัวอ่านในแอปประกาศเสียง ref นี้ไปแล้ว
     * หน้าเว็บใช้ตัดสินใจ "ไม่พูดซ้ำ" (แต่ยังโชว์บนจอ)
     */
    @JavascriptInterface
    public boolean wasAnnounced(String ref) {
        return AnnouncedStore.wasAnnounced(ctx, ref);
    }
}
