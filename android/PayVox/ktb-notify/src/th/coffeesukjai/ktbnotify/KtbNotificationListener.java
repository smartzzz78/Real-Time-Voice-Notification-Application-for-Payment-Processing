package th.coffeesukjai.ktbnotify;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * ดัก notification ของ Krungthai NEXT (ktbcs.netbank)
 * แล้วส่งเฉพาะรายการ "เงินเข้า" ไปที่เซิร์ฟเวอร์
 */
public class KtbNotificationListener extends NotificationListenerService {

    private static final List<String> recentKeys = new ArrayList<>();
    private static final long DEDUPE_WINDOW_MS = 60000;

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null) return;
            if (!AppConfig.KTB_PACKAGE.equals(sbn.getPackageName())) return;
            if (!AppConfig.isEnabled(this)) return;

            String text = extractText(sbn.getNotification());
            if (text.length() == 0) return;
            if (!AmountParser.looksLikeMoneyIn(text)) return;

            double amount = AmountParser.parse(text);
            if (amount <= 0) {
                EventLog.add(this, "อ่านยอดไม่ได้", text);
                return;
            }

            // กันแจ้งซ้ำเมื่อแอปธนาคารอัปเดต notification เดิม
            String dedupeKey = sbn.getKey() + "|" + Math.round(amount * 100)
                    + "|" + (sbn.getPostTime() / DEDUPE_WINDOW_MS);
            if (recentKeys.contains(dedupeKey)) return;
            recentKeys.add(dedupeKey);
            while (recentKeys.size() > 20) recentKeys.remove(0);

            String ref = "ktb-" + sbn.getPostTime() + "-" + Math.round(amount * 100);
            EventLog.add(this, "พบเงินเข้า", String.format(Locale.US, "%.2f", amount) + " • " + text);
            ApiClient.send(this, amount, ref, text, false);
        } catch (Throwable t) {
            EventLog.add(this, "ผิดพลาด", String.valueOf(t.getMessage()));
        }
    }

    private String extractText(Notification n) {
        if (n == null || n.extras == null) return "";
        Bundle ex = n.extras;
        StringBuilder sb = new StringBuilder();
        append(sb, ex.getCharSequence(Notification.EXTRA_TITLE));
        append(sb, ex.getCharSequence(Notification.EXTRA_TEXT));
        append(sb, ex.getCharSequence(Notification.EXTRA_BIG_TEXT));
        append(sb, ex.getCharSequence(Notification.EXTRA_SUB_TEXT));

        CharSequence[] lines = ex.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
        if (lines != null) {
            for (CharSequence line : lines) append(sb, line);
        }
        return sb.toString().trim();
    }

    private void append(StringBuilder sb, CharSequence cs) {
        if (cs == null) return;
        String s = cs.toString().trim();
        if (s.length() == 0) return;
        if (sb.length() > 0) sb.append(" | ");
        sb.append(s);
    }
}
