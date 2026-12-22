package th.coffeesukjai.ktbnotify;

/** ค่าคงที่ของแอป — URL ของเซิร์ฟเวอร์ + token สำหรับ action=notify */
public final class AppConfig {
    private AppConfig() {}

    // Apps Script Web App (current production deployment @45)
    public static final String API_URL =
        "https://script.google.com/macros/s/AKfycbzLBw5tDH3WJ9EnOsGfchQXjODxp_d5s-cKiHrAW1R0WXK3O16xhXPno3I0j8o5fiDu/exec";

    // token ฝั่งเซิร์ฟเวอร์ (Script Properties: NOTIFY_TOKEN)
    public static final String TOKEN = "__PAYVOX_NOTIFY_TOKEN__";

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
