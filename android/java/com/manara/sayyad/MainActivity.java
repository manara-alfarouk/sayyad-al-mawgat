package com.manara.sayyad;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;

/**
 * شاشة واحدة بس: بندي الـ WebView ملفات اللعبة اللي جوه التطبيق.
 * مفيش نت مطلوب، ومفيش أي حاجة بتتبعت بره.
 */
public class MainActivity extends Activity {

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);

        web.setBackgroundColor(Color.parseColor("#080d1a"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);

        if (Build.VERSION.SDK_INT >= 21) {
            getWindow().setStatusBarColor(Color.parseColor("#080d1a"));
            getWindow().setNavigationBarColor(Color.parseColor("#080d1a"));
        }

        // بنحفظ أحسن رقم في إعدادات التطبيق نفسه، مش في المتصفح
        web.addJavascriptInterface(new Store(this), "AndroidStore");

        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);
    }

    /** بيتكلم مع اللعبة من جوه الـ JavaScript عشان يحفظ أحسن رقم. */
    public static class Store {
        private final SharedPreferences sp;

        Store(Context c) {
            sp = c.getSharedPreferences("sayyad", Context.MODE_PRIVATE);
        }

        @JavascriptInterface
        public int getBest() {
            return sp.getInt("best", 0);
        }

        @JavascriptInterface
        public void setBest(int value) {
            sp.edit().putInt("best", value).apply();
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }
}
