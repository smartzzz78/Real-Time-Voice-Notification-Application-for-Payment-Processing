package th.coffeesukjai.ktbnotify;

/** ค่าคงที่ของแอป — URL ของเซิร์ฟเวอร์สำหรับ action=notify */
public final class AppConfig {
    private AppConfig() {}

    // Apps Script Web App (current production deployment @45)
    public static final String API_URL =
        "https://script.google.com/macros/s/AKfycby0LN5rdpWODefXP_uSa45mNfiBQlmiEb2FbC3C0atnhL8EvE1EpzD2oknZGKFbqQUu/exec";

    // แพ็กเกจของแอปธนาคารกรุงไทย (Krungthai NEXT)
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
}
