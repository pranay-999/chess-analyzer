package com.chessanalyzer.app;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/**
 * The app's only screen: a full-screen web view (Capacitor) showing Chess Analyzer.
 *
 * Android's back button goes back inside the app (review -> game list -> ...) like a browser's back.
 * The web app changes pages itself (history.pushState), and the web view's own back list doesn't see
 * those pages, so we ask the page to go back (history.back()). If the address hasn't changed a moment
 * later, there was nowhere to go back to: the app goes to the background, as Android apps do.
 */
public class MainActivity extends BridgeActivity {
    private static final long CHECK_AFTER_MS = 350;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge().getWebView();
                webView.evaluateJavascript("(function () { var before = location.href; history.back(); return before; })()",
                        before -> webView.postDelayed(() -> webView.evaluateJavascript("location.href", after -> {
                            if (after == null || after.equals(before)) moveTaskToBack(true);
                        }), CHECK_AFTER_MS));
            }
        });
    }
}
