package th.coffeesukjai.slipverify;

/** ค่าคงที่ของแอป — URL เว็บ, URL เซิร์ฟเวอร์, token, แพ็กเกจธนาคาร */
public final class AppConfig {
    private AppConfig() {}

    /** หน้าเว็บหลักที่แสดงในแอป (แก้เว็บแล้วไม่ต้อง build APK ใหม่) */
    public static final String WEB_URL =
        "https://smartzzz78.github.io/Real-Time-Voice-Notification-Application-for-Payment-Processing/index.html";

    /** โดเมนที่ให้เปิดในแอป (นอกจากนี้เปิดเบราว์เซอร์ภายนอก) */
    public static final String WEB_ORIGIN = "https://smartzzz78.github.io/Real-Time-Voice-Notification-Application-for-Payment-Processing/";

    /** Apps Script Web App (current production deployment @45) */
    public static final String API_URL =
        "https://script.google.com/macros/s/AKfycbzLBw5tDH3WJ9EnOsGfchQXjODxp_d5s-cKiHrAW1R0WXK3O16xhXPno3I0j8o5fiDu/exec";

    /** token ฝั่งเซิร์ฟเวอร์ (Script Properties: NOTIFY_TOKEN) */
    public static final String TOKEN = "__PAYVOX_NOTIFY_TOKEN__";

    /** แพ็กเกจของแอปธนาคารกรุงไทย (Krungthai NEXT) */
    public static final String KTB_PACKAGE = "ktbcs.netbank";

    public static final String PREFS = "ktb_notify";

    public static boolean isEnabled(android.content.Context ctx) {
        return ctx.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE)
                .getBoolean("enabled", true);
    }

    public static void setEnabled(android.content.Context ctx, boolean enabled) {
        ctx.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE)
                .edit().putBoolean("enabled", enabled).apply();
    }

    /** true = เคยเห็นหน้าตั้งค่าครั้งแรกแล้ว (ไม่ต้องเด้งซ้ำ) */
    public static boolean hasSeenSetup(android.content.Context ctx) {
        return ctx.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE)
                .getBoolean("seen_setup", false);
    }

    public static void markSeenSetup(android.content.Context ctx) {
        ctx.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE)
                .edit().putBoolean("seen_setup", true).apply();
    }
}
