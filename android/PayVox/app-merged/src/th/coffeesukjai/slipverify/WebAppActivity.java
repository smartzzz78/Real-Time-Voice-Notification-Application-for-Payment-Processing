package th.coffeesukjai.slipverify;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * หน้าหลักของแอป = หน้าเว็บ PayVox (โหลดจาก GitHub Pages)
 * แถบด้านบนบอกสถานะ "ตัวรับเงินเข้า" ที่ฝังอยู่ในแอปเดียวกัน
 */
public class WebAppActivity extends Activity {

    private static final int ACCENT = 0xFF006C49;
    private static final int TEXT = 0xFF1B1B1B;
    private static final int MUTED = 0xFF5A5A5A;
    private static final int BAD = 0xFFB00020;
    private static final int WARN = 0xFFB26A00;

    private static final int REQ_FILE = 1001;

    private WebView web;
    private TextView stripLabel;
    private View stripDot;
    private LinearLayout errorPanel;

    private ValueCallback<Uri[]> pendingFileCallback;

    private static final String SHIM_JS =
        "(function(){try{var b=window.AndroidVoice;if(!b)return;" +
        "if(!window.SpeechSynthesisUtterance){window.SpeechSynthesisUtterance=function(t){this.text=t;this.lang='th-TH';this.rate=1;this.pitch=1;this.voice=null;};}" +
        "var s=window.speechSynthesis;" +
        "if(!s){s={speak:function(){},cancel:function(){},pause:function(){},resume:function(){},getVoices:function(){return [];}};" +
        "try{Object.defineProperty(window,'speechSynthesis',{value:s,configurable:true});}catch(e){window.speechSynthesis=s;}}" +
        "s.speak=function(u){if(u&&u.text){try{b.speak(String(u.text),Number(u.rate)||1,Number(u.pitch)||1.05);}catch(e){}}};" +
        "s.cancel=function(){try{b.cancel();}catch(e){}};" +
        "s.getVoices=function(){return b.hasThaiVoice()?[{name:'Android TTS (ไทย)',lang:'th-TH',voiceURI:'android-th',localService:true,'default':true}]:[];};" +
        "window.__nativeVoiceShim=true;}catch(e){}})();";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        NativeTts.init(getApplicationContext());
        setContentView(buildUi());

        if (!hasNotificationAccess() && !AppConfig.hasSeenSetup(this)) {
            openSetup();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        updateStrip();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            try {
                web.loadUrl("about:blank");
                web.destroy();
            } catch (Throwable ignored) { /* ไม่เป็นไร */ }
            web = null;
        }
        NativeTts.shutdown();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    /* ---------------- UI ---------------- */

    private View buildUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.WHITE);

        root.addView(buildStrip());

        FrameLayout host = new FrameLayout(this);
        LinearLayout.LayoutParams hostParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        host.setLayoutParams(hostParams);
        root.addView(host);

        web = new WebView(this);
        web.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setBackgroundColor(Color.WHITE);
        host.addView(web);
        configureWeb();

        errorPanel = buildErrorPanel();
        host.addView(errorPanel);

        web.loadUrl(AppConfig.WEB_URL);
        return root;
    }

    private View buildStrip() {
        LinearLayout strip = new LinearLayout(this);
        strip.setOrientation(LinearLayout.HORIZONTAL);
        strip.setGravity(Gravity.CENTER_VERTICAL);
        strip.setPadding(dp(12), 0, dp(12), 0);
        strip.setBackgroundColor(0xFFE8F5EF);
        strip.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(38)));
        strip.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { openSetup(); }
        });

        stripDot = new View(this);
        LinearLayout.LayoutParams dotParams = new LinearLayout.LayoutParams(dp(8), dp(8));
        dotParams.rightMargin = dp(8);
        stripDot.setLayoutParams(dotParams);
        strip.addView(stripDot);

        stripLabel = new TextView(this);
        stripLabel.setTextSize(12);
        stripLabel.setTextColor(TEXT);
        stripLabel.setSingleLine(true);
        stripLabel.setLayoutParams(new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        strip.addView(stripLabel);

        TextView action = new TextView(this);
        action.setText("ตั้งค่า ›");
        action.setTextSize(12);
        action.setTypeface(Typeface.DEFAULT_BOLD);
        action.setTextColor(ACCENT);
        strip.addView(action);

        return strip;
    }

    private LinearLayout buildErrorPanel() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setBackgroundColor(Color.WHITE);
        panel.setPadding(dp(24), dp(24), dp(24), dp(24));
        panel.setVisibility(View.GONE);
        panel.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        TextView title = new TextView(this);
        title.setText("โหลดหน้าเว็บไม่ได้");
        title.setTextSize(16);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(TEXT);
        panel.addView(title);

        TextView sub = new TextView(this);
        sub.setText("ตรวจการเชื่อมต่ออินเทอร์เน็ตของมือถือ แล้วลองอีกครั้ง");
        sub.setTextSize(12);
        sub.setTextColor(MUTED);
        sub.setPadding(0, dp(6), 0, dp(14));
        panel.addView(sub);

        Button retry = new Button(this);
        retry.setText("ลองอีกครั้ง");
        retry.setAllCaps(false);
        retry.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                errorPanel.setVisibility(View.GONE);
                web.loadUrl(AppConfig.WEB_URL);
            }
        });
        panel.addView(retry);

        return panel;
    }

    /* ---------------- WebView ---------------- */

    private void configureWeb() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(false);
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportMultipleWindows(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " PayVox/1.2.3");

        web.addJavascriptInterface(new VoiceBridge(this), "AndroidVoice");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                return handleUrl(uri);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (errorPanel != null) errorPanel.setVisibility(View.GONE);
                view.evaluateJavascript(SHIM_JS, null);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame() && errorPanel != null) {
                    errorPanel.setVisibility(View.VISIBLE);
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (pendingFileCallback != null) {
                    pendingFileCallback.onReceiveValue(null);
                }
                pendingFileCallback = callback;

                Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                pick.setType("image/*");
                try {
                    startActivityForResult(Intent.createChooser(pick, "เลือกรูปสลิป"), REQ_FILE);
                    return true;
                } catch (Exception e) {
                    pendingFileCallback = null;
                    return false;
                }
            }
        });
    }

    /** true = แอปจัดการเอง (บล็อก/เปิดเบราว์เซอร์), false = ให้ WebView โหลดต่อ */
    private boolean handleUrl(Uri uri) {
        if (uri == null) return false;
        String url = uri.toString();

        if (url.startsWith(AppConfig.WEB_ORIGIN)) return false;
        if (url.startsWith("https://script.google.com")) return false;
        if (url.startsWith("https://accounts.google.com")) return false;
        if (url.startsWith("about:")) return false;

        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
            // ไม่มีเบราว์เซอร์ให้เปิด
        }
        return true;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode != REQ_FILE) {
            super.onActivityResult(requestCode, resultCode, data);
            return;
        }
        if (pendingFileCallback == null) return;

        Uri[] result = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                result = new Uri[n];
                for (int i = 0; i < n; i++) {
                    result[i] = data.getClipData().getItemAt(i).getUri();
                }
            } else if (data.getData() != null) {
                result = new Uri[]{ data.getData() };
            }
        }
        pendingFileCallback.onReceiveValue(result);
        pendingFileCallback = null;
    }

    /* ---------------- สถานะ ---------------- */

    private void updateStrip() {
        boolean access = hasNotificationAccess();
        boolean enabled = AppConfig.isEnabled(this);

        int color;
        String text;
        if (!access) {
            text = "ตัวรับเงินเข้า: ยังไม่อนุญาตให้อ่านการแจ้งเตือน — แตะ";
            color = BAD;
        } else if (!enabled) {
            text = "ตัวรับเงินเข้า: ปิดอยู่ — แตะเพื่อเปิด";
            color = WARN;
        } else {
            text = "ตัวรับเงินเข้า: พร้อม ✓";
            color = ACCENT;
        }

        if (stripLabel != null) stripLabel.setText(text);
        if (stripDot != null) {
            GradientDrawable dot = new GradientDrawable();
            dot.setShape(GradientDrawable.OVAL);
            dot.setColor(color);
            stripDot.setBackground(dot);
        }
    }

    private void openSetup() {
        AppConfig.markSeenSetup(this);
        startActivity(new Intent(this, SetupActivity.class));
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

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
