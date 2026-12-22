package th.coffeesukjai.slipverify;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * ดัก notification ของ Krungthai NEXT (ktbcs.netbank)
 * แล้วส่งเฉพาะรายการ "เงินเข้า" ไปที่เซิร์ฟเวอร์
 *
 * สำคัญ: เมื่อบันทึกสำเร็จจะ "ประกาศเสียงทันที" จากที่นี่
 * (ไม่ต้องรอหน้าเว็บ poll และทำงานได้แม้แอปอยู่เบื้องหลัง/จอดับ)
 */
public class KtbNotificationListener extends NotificationListenerService {

    private static final List<String> recentKeys = new ArrayList<String>();
    private static final long DEDUPE_WINDOW_MS = 60000;

    /** เก็บตัวอย่างข้อความ KTB ที่ยังไม่รู้จัก ไว้ให้ดูในหน้า log (ไม่บ่อยเกิน 3 นาที) */
    private static long lastSampleLogAt = 0L;
    private static final long SAMPLE_LOG_INTERVAL_MS = 180000;

    @Override
    public void onCreate() {
        super.onCreate();
        // เตรียมเสียงพูดไว้ล่วงหน้า เพื่อให้ประกาศได้ทันทีที่เงินเข้า
        NativeTts.init(getApplicationContext());
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (sbn == null) return;
            if (!AppConfig.KTB_PACKAGE.equals(sbn.getPackageName())) return;
            if (!AppConfig.isEnabled(this)) return;

            String text = extractText(sbn.getNotification());
            if (text.length() == 0) return;
            if (!AmountParser.looksLikeMoneyIn(text)) {
                // ไม่ใช่ "เงินเข้า" — เก็บตัวอย่างไว้เป็นหลักฐานว่าตัวอ่านเห็น notification จริง
                long now = System.currentTimeMillis();
                if (now - lastSampleLogAt > SAMPLE_LOG_INTERVAL_MS) {
                    lastSampleLogAt = now;
                    EventLog.add(this, "KTB แจ้งเตือนอื่น", text);
                }
                return;
            }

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

            final double finalAmount = amount;
            final String ref = "ktb-" + sbn.getPostTime() + "-" + Math.round(amount * 100);
            EventLog.add(this, "พบเงินเข้า", String.format(Locale.US, "%.2f", amount) + " • " + text);

            ApiClient.send(this, amount, ref, text, false, new ApiClient.Callback() {
                @Override
                public void onResult(boolean ok, boolean duplicate, String cbRef, String detail) {
                    if (!ok) return;

                    // ถ้า request แรกบันทึกสำเร็จแต่คำตอบขาดหาย การ retry จะได้ duplicate=true
                    // กรณีนั้นยังต้องประกาศเสียงหนึ่งครั้ง แต่ห้ามพูดซ้ำถ้าเคยประกาศแล้วจริง
                    if (duplicate && AnnouncedStore.wasAnnounced(getApplicationContext(), cbRef)) return;

                    // จำ ref ไว้ เพื่อให้หน้าเว็บไม่ประกาศซ้ำ
                    AnnouncedStore.mark(getApplicationContext(), cbRef);

                    String speech = "เงินเข้า " + formatAmount(finalAmount) + " บาท";
                    EventLog.add(getApplicationContext(), "ประกาศทันที", speech);
                    announce(speech);
                }
            });
        } catch (Throwable t) {
            EventLog.add(this, "ผิดพลาด", String.valueOf(t.getMessage()));
        }
    }

    /** 150.00 -> "150", 150.25 -> "150.25" (อ่านออกเสียงลื่นกว่า) */
    private static String formatAmount(double amount) {
        try {
            return new BigDecimal(String.format(Locale.US, "%.2f", amount))
                    .stripTrailingZeros()
                    .toPlainString();
        } catch (Throwable t) {
            return String.valueOf(amount);
        }
    }

    /** กริ่งสั้น ๆ แล้วพูดยอดเงิน (ไม่ต้องรอให้แอปเปิดอยู่) */
    private void announce(final String speech) {
        try {
            final android.media.ToneGenerator tone =
                    new android.media.ToneGenerator(android.media.AudioManager.STREAM_MUSIC, 80);
            tone.startTone(android.media.ToneGenerator.TONE_PROP_BEEP2, 320);

            new android.os.Handler(getMainLooper()).postDelayed(new Runnable() {
                @Override
                public void run() {
                    NativeTts.speak(speech, 1.0f, 1.05f);
                    new android.os.Handler(getMainLooper()).postDelayed(new Runnable() {
                        @Override
                        public void run() {
                            try { tone.release(); } catch (Throwable ignored) { /* ไม่เป็นไร */ }
                        }
                    }, 1500);
                }
            }, 340);
        } catch (Throwable t) {
            NativeTts.speak(speech, 1.0f, 1.05f);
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
