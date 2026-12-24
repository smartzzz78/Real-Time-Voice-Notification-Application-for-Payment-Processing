package th.coffeesukjai.ktbnotify;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import android.text.InputType;

public class MainActivity extends Activity {

    private static final int ACCENT = 0xFF006C49;
    private static final int TEXT = 0xFF1B1B1B;
    private static final int MUTED = 0xFF5A5A5A;

    private TextView statusView;
    private TextView batteryView;
    private TextView logView;
    private CheckBox enabledBox;

    private final Handler handler = new Handler();
    private final Runnable ticker = new Runnable() {
        @Override
        public void run() {
            refreshStatus();
            if (logView != null) logView.setText(EventLog.recent(MainActivity.this, 15));
            handler.postDelayed(this, 2000);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(buildUi());
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshStatus();
        handler.post(ticker);
    }

    @Override
    protected void onPause() {
        super.onPause();
        handler.removeCallbacks(ticker);
    }

    private View buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.WHITE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(24), dp(20), dp(28));
        scroll.addView(root);

        TextView title = text("KTB → เงินเข้า", 24, true, TEXT);
        root.addView(title);

        TextView subtitle = text("แจ้งเงินเข้าอัตโนมัติจาก Krungthai NEXT", 13, false, MUTED);
        subtitle.setPadding(0, dp(4), 0, dp(18));
        root.addView(subtitle);

        // --- สถานะการเข้าถึงการแจ้งเตือน ---
        LinearLayout statusCard = card();
        root.addView(statusCard);

        statusView = text("กำลังตรวจสอบ…", 15, true, TEXT);
        statusCard.addView(statusView);

        TextView statusHint = text("แอปต้องได้รับสิทธิ์อ่านการแจ้งเตือน จึงจะเห็นยอดเงินเข้า", 12, false, MUTED);
        statusHint.setPadding(0, dp(6), 0, dp(10));
        statusCard.addView(statusHint);

        Button grant = button("ตั้งค่าการเข้าถึงการแจ้งเตือน");
        grant.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this,
                            "เปิดหน้านี้ไม่ได้ — ไปที่ ตั้งค่า > การแจ้งเตือน > การเข้าถึงการแจ้งเตือน",
                            Toast.LENGTH_LONG).show();
                }
            }
        });
        statusCard.addView(grant);

        // --- เปิด/ปิดการทำงาน ---
        LinearLayout switchCard = card();
        root.addView(switchCard);

        enabledBox = new CheckBox(this);
        enabledBox.setText("เปิดใช้งานการส่งเงินเข้า");
        enabledBox.setTextColor(TEXT);
        enabledBox.setTextSize(15);
        enabledBox.setChecked(AppConfig.isEnabled(this));
        enabledBox.setPadding(0, dp(2), 0, dp(6));
        enabledBox.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                AppConfig.setEnabled(MainActivity.this, enabledBox.isChecked());
                EventLog.add(MainActivity.this,
                        enabledBox.isChecked() ? "เปิดใช้งาน" : "ปิดใช้งาน", "เปลี่ยนจากหน้าตั้งค่า");
            }
        });
        switchCard.addView(enabledBox);

        Button test = button("ทดสอบเชื่อมต่อเซิร์ฟเวอร์ (ไม่บันทึก)");
        test.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                ApiClient.send(MainActivity.this, 1.00, "test-" + System.currentTimeMillis(), "", true);
                Toast.makeText(MainActivity.this, "กำลังทดสอบ… ดูผลในรายการล่าสุด", Toast.LENGTH_SHORT).show();
            }
        });
        switchCard.addView(test);

        TextView privacy = text(
                "อ่านเฉพาะการแจ้งเตือนจากแอป Krungthai NEXT • ไม่เข้าถึงรหัส PIN/บัญชี • ส่งเฉพาะยอดเงินกับเวลา",
                11, false, MUTED);
        privacy.setPadding(0, dp(10), 0, 0);
        switchCard.addView(privacy);

        LinearLayout enrollCard = card();
        root.addView(enrollCard);
        enrollCard.addView(text("ผูกอุปกรณ์กับ workspace", 14, true, TEXT));
        TextView enrollHint = text("สร้างรหัสจากหน้าเว็บ RTPVA แล้วกรอกรหัส 12 ตัวที่นี่", 11, false, MUTED);
        enrollHint.setPadding(0, dp(6), 0, dp(8));
        enrollCard.addView(enrollHint);
        final EditText enrollmentCode = new EditText(this);
        enrollmentCode.setHint("รหัสผูก Android");
        enrollmentCode.setSingleLine(true);
        enrollmentCode.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS);
        enrollCard.addView(enrollmentCode);
        Button enroll = button("ผูกอุปกรณ์");
        enroll.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                String code = enrollmentCode.getText().toString().trim();
                if (code.length() != 12) {
                    Toast.makeText(MainActivity.this, "กรอกรหัส 12 ตัวอักษร", Toast.LENGTH_SHORT).show();
                    return;
                }
                ApiClient.enroll(MainActivity.this, code, new ApiClient.EnrollmentCallback() {
                    @Override
                    public void onResult(final boolean ok, final String detail) {
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                Toast.makeText(MainActivity.this, detail, Toast.LENGTH_LONG).show();
                                EventLog.add(MainActivity.this,
                                        ok ? "ผูกอุปกรณ์สำเร็จ" : "ผูกอุปกรณ์ไม่สำเร็จ", detail);
                            }
                        });
                    }
                });
            }
        });
        enrollCard.addView(enroll);

        // --- แบตเตอรี่ ---
        LinearLayout batteryCard = card();
        root.addView(batteryCard);

        batteryView = text("กำลังตรวจสอบแบตเตอรี่…", 13, false, TEXT);
        batteryCard.addView(batteryView);

        Button battery = button("ตั้งค่าประหยัดแบตเตอรี่");
        battery.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "เปิดหน้าตั้งค่าไม่ได้", Toast.LENGTH_SHORT).show();
                }
            }
        });
        batteryCard.addView(battery);

        // --- รายการล่าสุด ---
        TextView logTitle = text("รายการล่าสุด", 16, true, TEXT);
        logTitle.setPadding(dp(4), dp(22), 0, dp(8));
        root.addView(logTitle);

        logView = text(EventLog.recent(this, 15), 11, false, TEXT);
        logView.setTypeface(Typeface.MONOSPACE);
        logView.setBackgroundColor(0xFFF3F5F4);
        logView.setPadding(dp(12), dp(12), dp(12), dp(12));
        logView.setTextIsSelectable(true);
        root.addView(logView);

        TextView footer = text("เวอร์ชัน 1.0.0 • ทำงานเฉพาะเมื่อมือถือเปิดและออนไลน์", 11, false, MUTED);
        footer.setPadding(0, dp(18), 0, 0);
        root.addView(footer);

        return scroll;
    }

    private void refreshStatus() {
        boolean granted = hasNotificationAccess();
        if (statusView != null) {
            statusView.setText(granted ? "สถานะ: อนุญาตแล้ว ✓" : "สถานะ: ยังไม่อนุญาต");
            statusView.setTextColor(granted ? ACCENT : 0xFFB00020);
        }

        if (batteryView != null) {
            boolean ignoring = isIgnoringBattery();
            batteryView.setText(ignoring
                    ? "แบตเตอรี่: ตั้งค่าไม่จำกัดการทำงานแล้ว ✓"
                    : "แบตเตอรี่: ยังอาจถูกจำกัด — แนะนำตั้งค่าไม่จำกัดการทำงาน");
            batteryView.setTextColor(ignoring ? ACCENT : TEXT);
        }
    }

    private boolean hasNotificationAccess() {
        try {
            String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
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

    private LinearLayout card() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackgroundColor(0xFFFFFFFF);
        box.setPadding(dp(14), dp(14), dp(14), dp(14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(14);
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
