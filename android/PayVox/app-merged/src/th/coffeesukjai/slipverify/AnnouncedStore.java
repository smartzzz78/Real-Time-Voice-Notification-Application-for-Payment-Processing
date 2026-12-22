package th.coffeesukjai.slipverify;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.ArrayList;
import java.util.List;

/**
 * จำว่า ref ไหน "ประกาศเสียงไปแล้ว" โดยตัวอ่านในแอป
 *
 * เหตุผล: เมื่อ KTB เด้ง notification แอปจะประกาศเสียงทันที (ไม่ต้องรอ poll)
 * แล้วหน้าเว็บจะเห็นรายการเดียวกันภายหลัง — ต้องไม่พูดซ้ำ
 * หน้าเว็บถามผ่านสะพาน AndroidVoice.wasAnnounced(ref)
 */
public final class AnnouncedStore {
    private AnnouncedStore() {}

    private static final String KEY = "announced_refs";
    private static final int MAX = 40;
    private static final String SEP = "\n";

    public static synchronized void mark(Context ctx, String ref) {
        if (ref == null || ref.trim().length() == 0) return;
        List<String> refs = read(ctx);
        refs.remove(ref);
        refs.add(0, ref);
        while (refs.size() > MAX) refs.remove(refs.size() - 1);

        StringBuilder sb = new StringBuilder();
        for (String s : refs) {
            if (sb.length() > 0) sb.append(SEP);
            sb.append(s);
        }
        prefs(ctx).edit().putString(KEY, sb.toString()).apply();
    }

    public static synchronized boolean wasAnnounced(Context ctx, String ref) {
        if (ref == null || ref.trim().length() == 0) return false;
        return read(ctx).contains(ref);
    }

    private static List<String> read(Context ctx) {
        String all = prefs(ctx).getString(KEY, "");
        List<String> out = new ArrayList<String>();
        if (all == null || all.length() == 0) return out;
        String[] parts = all.split(SEP);
        for (int i = 0; i < parts.length; i++) {
            if (parts[i] != null && parts[i].trim().length() > 0) out.add(parts[i]);
        }
        return out;
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext()
                .getSharedPreferences(AppConfig.PREFS, Context.MODE_PRIVATE);
    }
}
