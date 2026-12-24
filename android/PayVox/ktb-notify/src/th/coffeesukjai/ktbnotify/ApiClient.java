package th.coffeesukjai.ktbnotify;

import android.content.Context;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/** ส่งยอดเงินเข้าไปที่ Apps Script (action=notify) */
public final class ApiClient {
    private ApiClient() {}

    public static void send(final Context ctx,
                            final double amount,
                            final String ref,
                            final String rawText,
                            final boolean dryRun) {
        final Context app = ctx.getApplicationContext();
        new Thread(new Runnable() {
            @Override
            public void run() {
                boolean ok = false;
                String detail;
                try {
                    String deviceId = DeviceAuth.deviceId(app);
                    String secret = DeviceAuth.secret(app);
                    long timestamp = System.currentTimeMillis();
                    String nonce = DeviceAuth.nonce();
                    String body = "{"
                            + "\"action\":\"notify\","
                            + "\"payload\":{"
                            + "\"deviceId\":\"" + deviceId + "\","
                            + "\"timestamp\":" + timestamp + ","
                            + "\"nonce\":\"" + nonce + "\","
                            + "\"signature\":\"" + DeviceAuth.signature(
                                    secret, deviceId, timestamp, nonce, amount, ref, dryRun) + "\","
                            + "\"amount\":" + String.format(Locale.US, "%.2f", amount) + ","
                            + "\"ref\":\"" + escape(ref) + "\","
                            + "\"dryRun\":" + (dryRun ? "true" : "false")
                            + "}}";

                    String resp = post(body);
                    ok = resp != null && resp.indexOf("\"ok\":true") >= 0;
                    detail = ok
                            ? String.format(Locale.US, "ยอด %.2f บาท • เซิร์ฟเวอร์ตอบ ok", amount)
                            : String.format(Locale.US, "ยอด %.2f • %s", amount, shorten(resp));
                } catch (Throwable t) {
                    detail = String.format(Locale.US, "ยอด %.2f • %s", amount, t.getClass().getSimpleName()
                            + (t.getMessage() == null ? "" : ": " + t.getMessage()));
                }

                String status = ok ? (dryRun ? "ทดสอบผ่าน" : "ส่งสำเร็จ") : "ส่งไม่สำเร็จ";
                EventLog.add(app, status, detail);
            }
        }).start();
    }

    public static void enroll(final Context ctx, final String code,
                              final EnrollmentCallback callback) {
        final Context app = ctx.getApplicationContext();
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    String deviceId = DeviceAuth.deviceId(app);
                    String secret = DeviceAuth.secret(app);
                    String body = "{"
                            + "\"action\":\"enrollNotifyDevice\","
                            + "\"payload\":{"
                            + "\"code\":\"" + escape(code) + "\","
                            + "\"deviceId\":\"" + deviceId + "\","
                            + "\"secret\":\"" + secret + "\""
                            + "}}";
                    String response = post(body);
                    boolean ok = response != null && response.indexOf("\"ok\":true") >= 0;
                    if (callback != null) callback.onResult(ok, ok
                            ? "ผูกอุปกรณ์สำเร็จ" : shorten(response));
                } catch (Throwable error) {
                    if (callback != null) callback.onResult(false, error.getMessage() == null
                            ? error.getClass().getSimpleName() : error.getMessage());
                }
            }
        }).start();
    }

    public interface EnrollmentCallback {
        void onResult(boolean ok, String detail);
    }

    private static String post(String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        HttpURLConnection conn = (HttpURLConnection) new URL(AppConfig.API_URL).openConnection();
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(25000);
        conn.setRequestMethod("POST");
        conn.setDoOutput(true);
        conn.setFixedLengthStreamingMode(bytes.length);
        conn.setRequestProperty("Content-Type", "text/plain;charset=utf-8");
        conn.setRequestProperty("User-Agent", "KtbNotify/1.0 (Android)");

        OutputStream os = conn.getOutputStream();
        try {
            os.write(bytes);
        } finally {
            os.close();
        }

        // Apps Script ตอบ 302 ไปที่ googleusercontent — ต้องตามเองด้วย GET
        for (int i = 0; i < 4; i++) {
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null) return "";
                conn = (HttpURLConnection) new URL(location).openConnection();
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(25000);
                conn.setRequestMethod("GET");
                conn.setRequestProperty("User-Agent", "KtbNotify/1.0 (Android)");
                continue;
            }

            InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            String text = is == null ? "" : readAll(is);
            conn.disconnect();
            return text;
        }

        conn.disconnect();
        return "";
    }

    private static String readAll(InputStream is) throws IOException {
        BufferedReader r = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        try {
            char[] buf = new char[2048];
            int n;
            while ((n = r.read(buf)) != -1) sb.append(buf, 0, n);
        } finally {
            r.close();
        }
        return sb.toString();
    }

    private static String escape(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", " ")
                .replace("\r", " ");
    }

    private static String shorten(String s) {
        if (s == null || s.length() == 0) return "ไม่มีคำตอบจากเซิร์ฟเวอร์";
        String t = s.replaceAll("\\s+", " ").trim();
        return t.length() > 120 ? t.substring(0, 120) + "…" : t;
    }
}
