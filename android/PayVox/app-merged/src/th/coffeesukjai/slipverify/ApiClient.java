package th.coffeesukjai.slipverify;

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

    /** ผลลัพธ์ที่ส่งกลับมา (ใช้สั่งประกาศเสียงทันทีเมื่อบันทึกสำเร็จ) */
    public interface Callback {
        void onResult(boolean ok, boolean duplicate, String ref, String detail);
    }

    public interface EnrollmentCallback {
        void onResult(boolean ok, String detail);
    }

    public static void send(final Context ctx,
                            final double amount,
                            final String ref,
                            final String rawText,
                            final boolean dryRun) {
        send(ctx, amount, ref, rawText, dryRun, null);
    }

    public static void send(final Context ctx,
                            final double amount,
                            final String ref,
                            final String rawText,
                            final boolean dryRun,
                            final Callback cb) {
        final Context app = ctx.getApplicationContext();
        new Thread(new Runnable() {
            @Override
            public void run() {
                boolean ok = false;
                boolean duplicate = false;
                String detail = "";
                final String deviceId = DeviceAuth.deviceId(app);
                final String secret = DeviceAuth.secret(app);
                final long timestamp = System.currentTimeMillis();
                final String nonce = DeviceAuth.nonce();
                final String signature = DeviceAuth.signature(
                        secret, deviceId, timestamp, nonce, amount, ref, dryRun);
                String body = "{"
                        + "\"action\":\"notify\","
                        + "\"payload\":{"
                        + "\"deviceId\":\"" + escape(deviceId) + "\","
                        + "\"timestamp\":" + timestamp + ","
                        + "\"nonce\":\"" + escape(nonce) + "\","
                        + "\"signature\":\"" + signature + "\","
                        + "\"amount\":" + String.format(Locale.US, "%.2f", amount) + ","
                        + "\"ref\":\"" + escape(ref) + "\","
                        + "\"dryRun\":" + (dryRun ? "true" : "false")
                        + "}}";

                // เงินเข้าจริงลองใหม่สูงสุด 3 ครั้งเมื่อเป็นปัญหาเครือข่าย/ไม่มีคำตอบ
                // ใช้ ref เดิมทุกครั้ง และ backend กันซ้ำ จึงไม่เพิ่มยอดซ้ำ
                int maxAttempts = dryRun ? 1 : 3;
                for (int attempt = 1; attempt <= maxAttempts && !ok; attempt++) {
                    try {
                        String resp = post(body);
                        ok = resp != null && resp.indexOf("\"ok\":true") >= 0;
                        duplicate = resp != null && resp.indexOf("\"duplicate\":true") >= 0;
                        detail = ok
                                ? String.format(Locale.US, "ยอด %.2f บาท • เซิร์ฟเวอร์ตอบ ok (ครั้งที่ %d)",
                                    amount, attempt)
                                : String.format(Locale.US, "ยอด %.2f • %s", amount, shorten(resp));

                        // JSON ok:false คือ server ปฏิเสธจริง (เช่น token ผิด) — retry ไม่ช่วย
                        if (resp != null && resp.indexOf("\"ok\":false") >= 0) break;
                    } catch (Throwable t) {
                        detail = String.format(Locale.US, "ยอด %.2f • ครั้งที่ %d: %s", amount, attempt,
                                t.getClass().getSimpleName()
                                        + (t.getMessage() == null ? "" : ": " + t.getMessage()));
                    }

                    if (!ok && attempt < maxAttempts) {
                        try {
                            Thread.sleep(attempt == 1 ? 1500L : 4000L);
                        } catch (InterruptedException interrupted) {
                            Thread.currentThread().interrupt();
                            break;
                        }
                    }
                }

                String status = ok ? (dryRun ? "ทดสอบผ่าน" : "ส่งสำเร็จ") : "ส่งไม่สำเร็จ";
                EventLog.add(app, status, detail);

                if (cb != null) {
                    try {
                        cb.onResult(ok, duplicate, ref, detail);
                    } catch (Throwable ignored) {
                        // callback ผิดพลาดไม่ควรทำให้ thread ตาย
                    }
                }
            }
        }).start();
    }

    public static void enroll(final Context ctx, final String code, final EnrollmentCallback cb) {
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
                    if (cb != null) cb.onResult(ok, ok ? "ผูกอุปกรณ์สำเร็จ" : shorten(response));
                } catch (Throwable error) {
                    if (cb != null) cb.onResult(false, error.getMessage() == null
                            ? error.getClass().getSimpleName() : error.getMessage());
                }
            }
        }).start();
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
        conn.setRequestProperty("User-Agent", "PayVox/1.2.3 (Android)");

        OutputStream os = conn.getOutputStream();
        try {
            os.write(bytes);
        } finally {
            os.close();
        }

        // Apps Script อาจตอบ 302 ไปที่ googleusercontent — ต้องตามเองด้วย GET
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
                conn.setRequestProperty("User-Agent", "PayVox/1.2.3 (Android)");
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
