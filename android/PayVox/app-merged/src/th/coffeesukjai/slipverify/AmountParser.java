package th.coffeesukjai.slipverify;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * อ่านยอดเงินจากข้อความแจ้งเตือนของธนาคาร
 *
 * ตัวอย่างที่รองรับ:
 *   "เงินเข้า 150.00 บาท"
 *   "มีเงินเข้าบัญชี xxx-x-x1234-5 จำนวน 1,250.50 บาท"
 *   "รับโอนเงิน 150 บาท"
 *   "Krungthai NEXT เงินเข้า 99.00 บาท เวลา 14:28"
 *   "เงินเข้า 1,500.00 บาท ยอดคงเหลือ 20,000.00 บาท" -> 1500 (ไม่ใช่ยอดคงเหลือ)
 */
public final class AmountParser {
    private AmountParser() {}

    private static final String[] IN_KEYWORDS = {
        "เงินเข้า", "รับเงิน", "รับโอน", "โอนเข้า", "เงินโอนเข้า", "ฝากเงิน",
        "deposit", "credited", "received", "incoming"
    };

    private static final String[] OUT_KEYWORDS = {
        "เงินออก", "ถอน", "โอนออก", "จ่ายบิล", "ชำระ", "หักบัญชี", "โอนให้",
        "withdraw", "debited", "payment", "purchase"
    };

    private static final String[] BALANCE_KEYWORDS = {
        "คงเหลือ", "balance", "remaining"
    };

    private static final Pattern DECIMAL_AMOUNT = Pattern.compile(
        "(?<![\\d.,])(\\d{1,3}(?:,\\d{3})+|\\d+)\\.(\\d{2})(?!\\d)");

    private static final Pattern BAHT_AMOUNT = Pattern.compile(
        "(?<![\\d.,])(\\d{1,3}(?:,\\d{3})+|\\d+)\\s*(?:บาท|thb|฿)");

    private static final Pattern AFTER_KEYWORD = Pattern.compile(
        "(?:จำนวน|amount|ยอดเงิน|รับโอน|รับเงิน)[^0-9]{0,8}(\\d{1,3}(?:,\\d{3})*(?:\\.\\d{1,2})?)(?!\\d)");

    public static String normalize(String s) {
        if (s == null) return "";
        return s.replace('\u00A0', ' ')
                .replace('\u202F', ' ')
                .replaceAll("\\s+", " ")
                .trim()
                .toLowerCase(Locale.ROOT);
    }

    public static boolean looksLikeMoneyIn(String raw) {
        String t = normalize(raw);
        if (t.isEmpty()) return false;

        boolean hasIn = false;
        for (String k : IN_KEYWORDS) {
            if (t.contains(k)) { hasIn = true; break; }
        }
        if (!hasIn) return false;

        for (String k : OUT_KEYWORDS) {
            if (t.contains(k)) return false;
        }
        return true;
    }

    /** คืนยอดเงิน (0 ถ้าอ่านไม่ได้) */
    public static double parse(String raw) {
        String t = normalize(raw);
        if (t.isEmpty()) return 0;
        // ถ้าไม่ใช่รายการเงินเข้า ไม่ต้องพยายามอ่านยอด
        if (!looksLikeMoneyIn(t)) return 0;

        int firstIn = firstInKeywordIndex(t);

        // 1) ยอดที่อยู่หลังคำบอกจำนวน/เงินเข้า (แม่นสุด)
        Matcher kw = AFTER_KEYWORD.matcher(t);
        while (kw.find()) {
            double v = toAmount(kw.group(1));
            if (isValid(v)) return v;
        }

        // 2) ยอดที่มีทศนิยม 2 ตำแหน่ง — ให้คะแนนตามบริบท
        Matcher dm = DECIMAL_AMOUNT.matcher(t);
        double best = 0;
        int bestScore = Integer.MIN_VALUE;
        while (dm.find()) {
            double v = toAmount(dm.group(1) + "." + dm.group(2));
            if (!isValid(v)) continue;

            int score = 0;
            String before = t.substring(Math.max(0, dm.start() - 24), dm.start());
            String after = t.substring(Math.min(dm.end(), t.length()), Math.min(dm.end() + 10, t.length()));

            if (after.contains("บาท") || after.contains("thb") || after.contains("฿")) score += 3;
            if (before.contains("จำนวน") || before.contains("amount")) score += 2;
            if (firstIn >= 0 && dm.start() > firstIn && dm.start() - firstIn <= 50) score += 5;
            if (containsAny(before, BALANCE_KEYWORDS)) score -= 6;

            if (score > bestScore) { bestScore = score; best = v; }
        }
        if (best > 0 && bestScore > 0) return best;

        // 3) จำนวนเต็มที่ตามด้วย "บาท"
        Matcher bm = BAHT_AMOUNT.matcher(t);
        while (bm.find()) {
            double v = toAmount(bm.group(1));
            if (isValid(v)) return v;
        }

        return 0;
    }

    private static int firstInKeywordIndex(String t) {
        int best = -1;
        for (String k : IN_KEYWORDS) {
            int idx = t.indexOf(k);
            if (idx >= 0 && (best == -1 || idx < best)) best = idx;
        }
        return best;
    }

    private static boolean containsAny(String haystack, String[] needles) {
        for (String n : needles) {
            if (haystack.contains(n)) return true;
        }
        return false;
    }

    private static double toAmount(String s) {
        try {
            return Double.parseDouble(s.replace(",", "").trim());
        } catch (Exception e) {
            return 0;
        }
    }

    private static boolean isValid(double v) {
        return v >= 0.01 && v < 10000000;
    }
}
