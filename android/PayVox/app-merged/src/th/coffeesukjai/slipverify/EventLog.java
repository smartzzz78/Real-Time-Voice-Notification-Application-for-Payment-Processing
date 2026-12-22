package th.coffeesukjai.slipverify;

import android.content.Context;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** เก็บ log รายการล่าสุดไว้ในเครื่อง (ไม่ส่งข้อความดิบขึ้นเซิร์ฟเวอร์) */
public final class EventLog {
    private EventLog() {}

    private static final String FILE_NAME = "events.log";
    private static final int MAX_LINES = 200;

    public static synchronized void add(Context ctx, String status, String message) {
        try {
            String line = new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date())
                    + " | " + status + " | " + oneLine(message);
            File f = new File(ctx.getFilesDir(), FILE_NAME);
            List<String> lines = readLines(f);
            lines.add(line);
            while (lines.size() > MAX_LINES) lines.remove(0);
            writeLines(f, lines);
        } catch (Throwable ignored) {
            // log ล้มเหลวไม่ควรทำให้แอปพัง
        }
    }

    /** คืนข้อความ log ใหม่สุดก่อน จำนวนสูงสุด max บรรทัด */
    public static synchronized String recent(Context ctx, int max) {
        try {
            List<String> lines = readLines(new File(ctx.getFilesDir(), FILE_NAME));
            if (lines.isEmpty()) return "(ยังไม่มีรายการ)\n";
            int from = Math.max(0, lines.size() - max);
            StringBuilder sb = new StringBuilder();
            for (int i = lines.size() - 1; i >= from; i--) {
                sb.append(lines.get(i)).append('\n');
            }
            return sb.toString();
        } catch (Throwable t) {
            return "(อ่าน log ไม่ได้)\n";
        }
    }

    private static String oneLine(String s) {
        if (s == null) return "";
        String t = s.replace('\n', ' ').replace('\r', ' ').replaceAll("\\s+", " ").trim();
        return t.length() > 160 ? t.substring(0, 160) + "…" : t;
    }

    private static List<String> readLines(File f) throws Exception {
        List<String> out = new ArrayList<String>();
        if (!f.exists()) return out;
        BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), "UTF-8"));
        try {
            String line;
            while ((line = r.readLine()) != null) {
                if (line.trim().length() > 0) out.add(line);
            }
        } finally {
            r.close();
        }
        return out;
    }

    private static void writeLines(File f, List<String> lines) throws Exception {
        OutputStreamWriter w = new OutputStreamWriter(new FileOutputStream(f, false), "UTF-8");
        try {
            for (String line : lines) {
                w.write(line);
                w.write("\n");
            }
        } finally {
            w.close();
        }
    }
}
