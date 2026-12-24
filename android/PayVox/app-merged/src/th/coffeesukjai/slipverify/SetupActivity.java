package th.coffeesukjai.slipverify;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.PowerManager;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.text.InputType;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** หน้าตั้งค่าตัวรับเงินเข้าอัตโนมัติ (สิทธิ์ / แบตเตอรี่ / ทดสอบ / log) */
public class SetupActivity extends Activity {

    private static final String VERSION_NAME = "1.2.3";
    private static final int VERSION_CODE = 7;

    private static final int ACCENT = 0xFF006C49;
    private static final int TEXT = 0xFF1B1B1B;
    private static final int MUTED = 0xFF5A5A5A;
    private static final int BAD = 0xFFB00020;

    private TextView statusView;
    private TextView batteryView;
    private TextView logView;
    private TextView diagView;
    private CheckBox enabledBox;

    private final Handler handler = new Handler();
    private final Runnable ticker = new Runnable() {
        @Override
        public void run() {
            refreshStatus();
            if (logView != null) logView.setText(EventLog.recent(SetupActivity.this, 15));
            handler.postDelayed(this, 2000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        NativeTts.init(getApplicationContext());
        setContentView(buildUi());
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (hasNotificationAccess()) requestRebind();
        refreshStatus();
        handler.post(ticker);
    }

    @Override
    protected void onPause() {
        super.onPause();
        handler.removeCallbacks(ticker);
    }

    private View buildUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFFF7F9F8);

        root.addView(buildHeader());

        ScrollView scroll = new ScrollView(this);
        scroll.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        root.addView(scroll);

        LinearLayout body = new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(16), dp(16), dp(16), dp(28));
        scroll.addView(body);

        // ---- สถานะสิทธิ์ ----
        LinearLayout statusCard = card();
        body.addView(statusCard);

        statusView = text("กำลังตรวจสอบ…", 15, true, TEXT);
        statusCard.addView(statusView);

        TextView hint = text("แอปต้องได้สิทธิ์อ่านการแจ้งเตือน จึงจะเห็นยอดเงินเข้าจาก Krungthai NEXT",
                12, false, MUTED);
        hint.setPadding(0, dp(6), 0, dp(10));
        statusCard.addView(hint);

        TextView steps = text(
                "วิธีอนุญาต (Android 13 ขึ้นไป)\n"
                        + "1) กดปุ่ม ① → เปิดหน้าข้อมูลแอป → แตะ ⋮ มุมขวาบน → \"อนุญาตการตั้งค่าที่จำกัด\" "
                        + "แล้วยืนยันด้วย PIN/ลายนิ้วมือ\n"
                        + "2) กดปุ่ม ② → เปิดสวิตช์ \"PayVox\"\n"
                        + "3) กลับมาหน้านี้ ต้องขึ้น \"อนุญาตแล้ว ✓\"\n\n"
                        + "ถ้าไม่มีเมนู ⋮ หรือไม่เห็นชื่อแอปในลิสต์ → อ่าน \"ปัญหาที่พบบ่อย\" ด้านล่าง",
                12, false, TEXT);
        steps.setPadding(0, 0, 0, dp(10));
        steps.setLineSpacing(dp(3), 1f);
        statusCard.addView(steps);

        Button appInfo = button("① เปิดข้อมูลแอป (สำหรับ \"อนุญาตการตั้งค่าที่จำกัด\")");
        appInfo.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { openAppInfo(); }
        });
        statusCard.addView(appInfo);

        Button detail = button("② เปิดหน้าการเข้าถึงการแจ้งเตือนของแอปนี้");
        detail.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { openListenerDetail(); }
        });
        statusCard.addView(detail);

        Button list = button("③ ดูรายการการเข้าถึงการแจ้งเตือนทั้งหมด");
        list.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { openListenerList(); }
        });
        statusCard.addView(list);

        // ---- ปัญหาที่พบบ่อย ----
        LinearLayout helpCard = card();
        body.addView(helpCard);

        TextView helpTitle = text("ปัญหาที่พบบ่อย", 14, true, TEXT);
        helpTitle.setPadding(0, 0, 0, dp(6));
        helpCard.addView(helpTitle);

        TextView help = text(
                "• Android 13 ขึ้นไป: แอปที่ติดตั้งจากไฟล์ APK จะถูก \"จำกัดการตั้งค่า\" "
                        + "สวิตช์จะกดไม่ได้จนกว่าจะอนุญาตในหน้าข้อมูลแอป (⋮) ก่อน\n\n"
                        + "• ไม่เห็นชื่อแอปในลิสต์: ปิดแอปนี้จาก recent apps แล้วเปิดใหม่ 1 ครั้ง "
                        + "(ระบบจะลงทะเบียนตัวอ่านตอนแอปถูกเปิด) หรือรีสตาร์ทเครื่อง 1 ครั้ง\n\n"
                        + "• MIUI/HyperOS (Xiaomi), ColorOS (OPPO), Funtouch (vivo), One UI (Samsung): "
                        + "บางรุ่นมีหน้าสิทธิ์พิเศษของยี่ห้อแยก — อนุญาต \"การเข้าถึงการแจ้งเตือน\" / "
                        + "\"Autostart\" เพิ่มด้วย\n\n"
                        + "• ถ้าเครื่องอยู่ในโหมดเด็ก / มีแอปจัดการอุปกรณ์ (MDM) / นโยบายองค์กร "
                        + "สิทธิ์นี้อาจถูกบล็อกถาวร — ต้องถอดนโยบายหรือสร้างโปรไฟล์ใหม่\n\n"
                        + "• เปิดสวิตช์ได้แล้วแต่แอปยังขึ้น \"ยังไม่อนุญาต\": กดปุ่ม ② ตรวจว่าสวิตช์ติดจริง "
                        + "แล้วกด ‹ ออกและเข้าแอปใหม่ (สถานะจะรีเฟรช)",
                11, false, TEXT);
        help.setLineSpacing(dp(2), 1f);
        helpCard.addView(help);

        // ---- เปิด/ปิด + ทดสอบ ----
        LinearLayout switchCard = card();
        body.addView(switchCard);

        enabledBox = new CheckBox(this);
        enabledBox.setText("เปิดใช้งานการส่งเงินเข้าอัตโนมัติ");
        enabledBox.setTextColor(TEXT);
        enabledBox.setTextSize(15);
        enabledBox.setChecked(AppConfig.isEnabled(this));
        enabledBox.setPadding(0, dp(2), 0, dp(6));
        enabledBox.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                AppConfig.setEnabled(SetupActivity.this, enabledBox.isChecked());
                EventLog.add(SetupActivity.this,
                        enabledBox.isChecked() ? "เปิดใช้งาน" : "ปิดใช้งาน", "เปลี่ยนจากหน้าตั้งค่า");
            }
        });
        switchCard.addView(enabledBox);

        Button test = button("ทดสอบเชื่อมต่อเซิร์ฟเวอร์ (ไม่บันทึก)");
        test.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                ApiClient.send(SetupActivity.this, 1.00, "test-" + System.currentTimeMillis(), "", true);
                Toast.makeText(SetupActivity.this, "กำลังทดสอบ… ดูผลในรายการล่าสุด",
                        Toast.LENGTH_SHORT).show();
            }
        });
        switchCard.addView(test);

        Button testVoice = button("ทดสอบเสียงประกาศ (ในเครื่อง)");
        testVoice.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                NativeTts.init(getApplicationContext());
                NativeTts.speak("เงินเข้า 150 บาท", 1.0f, 1.05f);
                Toast.makeText(SetupActivity.this,
                        "ถ้าไม่ได้ยินเสียง: เพิ่มเสียงพูดภาษาไทยใน ตั้งค่า > ภาษาและการป้อนข้อมูล > "
                                + "แปลงข้อความเป็นคำพูด",
                        Toast.LENGTH_LONG).show();
            }
        });
        switchCard.addView(testVoice);

        TextView privacy = text(
                "อ่านเฉพาะการแจ้งเตือนจากแอป Krungthai NEXT • ไม่เข้าถึงรหัส PIN/บัญชี • ส่งเฉพาะยอดเงินกับเวลา",
                11, false, MUTED);
        privacy.setPadding(0, dp(10), 0, 0);
        switchCard.addView(privacy);

        LinearLayout enrollCard = card();
        body.addView(enrollCard);
        TextView enrollTitle = text("ผูกอุปกรณ์กับ workspace", 14, true, TEXT);
        enrollCard.addView(enrollTitle);
        TextView enrollHint = text(
                "กดสร้างรหัสจากหน้าเว็บ RTPVA แล้วกรอกรหัส 12 ตัวที่นี่ "
                        + "การผูกอุปกรณ์จะทำครั้งเดียวและ credential จะเก็บใน Android Keystore",
                11, false, MUTED);
        enrollHint.setPadding(0, dp(6), 0, dp(8));
        enrollCard.addView(enrollHint);
        final EditText enrollmentCode = new EditText(this);
        enrollmentCode.setHint("รหัสผูก Android");
        enrollmentCode.setSingleLine(true);
        enrollmentCode.setInputType(InputType.TYPE_CLASS_TEXT
                | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS);
        enrollCard.addView(enrollmentCode);
        Button enroll = button("ผูกอุปกรณ์");
        enroll.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String code = enrollmentCode.getText().toString().trim();
                if (code.length() != 12) {
                    Toast.makeText(SetupActivity.this, "กรอกรหัส 12 ตัวอักษร", Toast.LENGTH_SHORT).show();
                    return;
                }
                ApiClient.enroll(SetupActivity.this, code, new ApiClient.EnrollmentCallback() {
                    @Override
                    public void onResult(final boolean ok, final String detail) {
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                Toast.makeText(SetupActivity.this, detail, Toast.LENGTH_LONG).show();
                                EventLog.add(SetupActivity.this,
                                        ok ? "ผูกอุปกรณ์สำเร็จ" : "ผูกอุปกรณ์ไม่สำเร็จ", detail);
                            }
                        });
                    }
                });
            }
        });
        enrollCard.addView(enroll);

        // ---- แบตเตอรี่ ----
        LinearLayout batteryCard = card();
        body.addView(batteryCard);

        batteryView = text("กำลังตรวจสอบแบตเตอรี่…", 13, false, TEXT);
        batteryCard.addView(batteryView);

        Button battery = button("ตั้งค่าประหยัดแบตเตอรี่");
        battery.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                } catch (Exception e) {
                    Toast.makeText(SetupActivity.this, "เปิดหน้าตั้งค่าไม่ได้", Toast.LENGTH_SHORT).show();
                }
            }
        });
        batteryCard.addView(battery);

        // ---- log ----
        LinearLayout logCard = card();
        body.addView(logCard);

        TextView logTitle = text("รายการล่าสุด", 14, true, TEXT);
        logTitle.setPadding(0, 0, 0, dp(4));
        logCard.addView(logTitle);

        TextView logHint = text(
                "ถ้าเห็นบรรทัดขึ้นต้นด้วย \"KTB\" แปลว่าตัวอ่านทำงานแล้ว — "
                        + "ถ้าขึ้น \"อ่านยอดไม่ได้\" ให้ส่งบรรทัดนั้นมาเพื่อจูนการอ่านยอด",
                11, false, MUTED);
        logHint.setPadding(0, 0, 0, dp(8));
        logCard.addView(logHint);

        logView = text(EventLog.recent(this, 15), 11, false, TEXT);
        logView.setTypeface(Typeface.MONOSPACE);
        logView.setBackgroundColor(0xFFF1F4F2);
        logView.setPadding(dp(10), dp(10), dp(10), dp(10));
        logView.setTextIsSelectable(true);
        logCard.addView(logView);

        // ---- ข้อมูลวินิจฉัย ----
        LinearLayout diagCard = card();
        body.addView(diagCard);

        TextView diagTitle = text("ข้อมูลวินิจฉัย", 14, true, TEXT);
        diagTitle.setPadding(0, 0, 0, dp(6));
        diagCard.addView(diagTitle);

        diagView = text("", 10, false, TEXT);
        diagView.setTypeface(Typeface.MONOSPACE);
        diagView.setBackgroundColor(0xFFF1F4F2);
        diagView.setPadding(dp(10), dp(10), dp(10), dp(10));
        diagView.setTextIsSelectable(true);
        diagCard.addView(diagView);

        Button copy = button("คัดลอกข้อมูลวินิจฉัย");
        copy.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { copyDiagnostics(); }
        });
        diagCard.addView(copy);

        // ---- เกี่ยวกับ ----
        LinearLayout aboutCard = card();
        body.addView(aboutCard);

        TextView about = text(
                "เวอร์ชัน " + VERSION_NAME + " • แอปเดียวรวมตัวรับเงินเข้า\n"
                        + "หน้าเว็บ: " + AppConfig.WEB_URL + "\n"
                        + "ทำงานเฉพาะเมื่อมือถือเปิดและออนไลน์",
                11, false, MUTED);
        aboutCard.addView(about);

        return root;
    }

    private View buildHeader() {
        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(8), dp(6), dp(12), dp(6));
        header.setBackgroundColor(Color.WHITE);
        header.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));

        TextView back = new TextView(this);
        back.setText("‹");
        back.setTextSize(26);
        back.setTextColor(TEXT);
        back.setGravity(Gravity.CENTER);
        back.setLayoutParams(new LinearLayout.LayoutParams(dp(44), dp(44)));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { finish(); }
        });
        header.addView(back);

        TextView title = text("ตัวรับเงินเข้า (Krungthai NEXT)", 16, true, TEXT);
        header.addView(title);

        return header;
    }

    /* ---------------- การเปิดหน้าตั้งค่าของระบบ ---------------- */

    /** หน้าข้อมูลแอป — ที่เดียวที่มีเมนู ⋮ "อนุญาตการตั้งค่าที่จำกัด" (Android 13+) */
    private void openAppInfo() {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            Toast.makeText(this,
                    "เปิดหน้าไม่ได้ — ไปที่ ตั้งค่า > แอป > PayVox",
                    Toast.LENGTH_LONG).show();
        }
    }

    /**
     * หน้าการเข้าถึงการแจ้งเตือน "ของแอปนี้โดยตรง" (Android 11 ขึ้นไป)
     * ลดปัญหาเครื่องบางรุ่นซ่อนแอปไว้ลึกในรายการรวม
     */
    private void openListenerDetail() {
        ComponentName cn = new ComponentName(this, KtbNotificationListener.class);
        if (Build.VERSION.SDK_INT >= 30) {
            try {
                Intent i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS);
                i.putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, cn.flattenToString());
                startActivity(i);
                return;
            } catch (Exception ignored) {
                // เครื่องนี้ไม่รองรับ -> ใช้หน้ารวมแทน
            }
        }
        openListenerList();
    }

    private void openListenerList() {
        try {
            startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
        } catch (Exception e) {
            Toast.makeText(this,
                    "เปิดหน้านี้ไม่ได้ — ไปที่ ตั้งค่า > การแจ้งเตือน > การเข้าถึงการแจ้งเตือน",
                    Toast.LENGTH_LONG).show();
        }
    }

    /** ขอให้ระบบผูก service ใหม่ทันที (ไม่ต้องรีสตาร์ทเครื่องหลังอนุญาต) */
    private void requestRebind() {
        try {
            NotificationListenerService.requestRebind(
                    new ComponentName(this, KtbNotificationListener.class));
        } catch (Throwable ignored) {
            // ถ้าขอไม่ได้ก็รอระบบผูกให้เอง
        }
    }

    /* ---------------- สถานะ ---------------- */

    private void refreshStatus() {
        boolean granted = hasNotificationAccess();
        if (statusView != null) {
            statusView.setText(granted ? "สถานะ: อนุญาตแล้ว ✓" : "สถานะ: ยังไม่อนุญาต");
            statusView.setTextColor(granted ? ACCENT : BAD);
        }

        if (batteryView != null) {
            boolean ignoring = isIgnoringBattery();
            batteryView.setText(ignoring
                    ? "แบตเตอรี่: ตั้งค่าไม่จำกัดการทำงานแล้ว ✓"
                    : "แบตเตอรี่: ยังอาจถูกจำกัด — แนะนำตั้งค่าไม่จำกัดการทำงาน");
            batteryView.setTextColor(ignoring ? ACCENT : TEXT);
        }

        if (enabledBox != null) {
            boolean enabled = AppConfig.isEnabled(this);
            if (enabledBox.isChecked() != enabled) enabledBox.setChecked(enabled);
        }

        if (diagView != null) diagView.setText(diagnosticsText());
    }

    private boolean hasNotificationAccess() {
        try {
            if (Build.VERSION.SDK_INT >= 27) {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null && nm.isNotificationListenerAccessGranted(
                        new ComponentName(this, KtbNotificationListener.class))) {
                    return true;
                }
            }
        } catch (Throwable ignored) { /* ใช้วิธีสำรอง */ }

        try {
            String flat = Settings.Secure.getString(getContentResolver(),
                    "enabled_notification_listeners");
            return flat != null && flat.contains(getPackageName());
        } catch (Throwable t) {
            return false;
        }
    }

    private boolean isIgnoringBattery() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
        } catch (Throwable t) {
            return false;
        }
    }

    private String diagnosticsText() {
        StringBuilder sb = new StringBuilder();
        try {
            sb.append("แอป: ").append(VERSION_NAME).append(" (").append(VERSION_CODE).append(")\n");
            sb.append("Android: ").append(Build.VERSION.RELEASE)
                    .append(" (SDK ").append(Build.VERSION.SDK_INT).append(")\n");
            sb.append("รุ่น: ").append(Build.BRAND).append(" ")
                    .append(Build.MANUFACTURER).append(" ").append(Build.MODEL).append("\n");
            sb.append("แพ็กเกจ: ").append(getPackageName()).append("\n");
            sb.append("ตัวอ่าน: ").append(new ComponentName(this, KtbNotificationListener.class)
                    .flattenToShortString()).append("\n");
            sb.append("สิทธิ์: ").append(hasNotificationAccess() ? "อนุญาตแล้ว" : "ยังไม่อนุญาต")
                    .append("\n");
            String flat = Settings.Secure.getString(getContentResolver(),
                    "enabled_notification_listeners");
            if (flat == null || flat.length() == 0) {
                sb.append("รายการที่อนุญาต: (ว่าง)");
            } else {
                String shown = flat.length() > 400 ? flat.substring(0, 400) + "…" : flat;
                sb.append("รายการที่อนุญาต: ").append(shown.replace(':', '\n'));
            }
        } catch (Throwable t) {
            sb.append("อ่านข้อมูลไม่ได้: ").append(t.getClass().getSimpleName());
        }
        return sb.toString();
    }

    private void copyDiagnostics() {
        try {
            ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            if (cm == null) throw new IllegalStateException("no clipboard");
            cm.setPrimaryClip(ClipData.newPlainText("diagnostics", diagnosticsText()));
            Toast.makeText(this, "คัดลอกแล้ว — วางส่งในแชทได้เลย", Toast.LENGTH_SHORT).show();
        } catch (Throwable t) {
            Toast.makeText(this, "คัดลอกไม่ได้ — เลือกข้อความแล้วคัดลอกเอง",
                    Toast.LENGTH_LONG).show();
        }
    }

    /* ---------------- widget helpers ---------------- */

    private LinearLayout card() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.WHITE);
        bg.setCornerRadius(dp(12));
        bg.setStroke(1, 0xFFE1E7E4);
        box.setBackground(bg);
        box.setPadding(dp(14), dp(14), dp(14), dp(14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(12);
        box.setLayoutParams(lp);
        return box;
    }

    private Button button(String label) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(14);
        return b;
    }

    private TextView text(String s, int sizeSp, boolean bold, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sizeSp);
        t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
