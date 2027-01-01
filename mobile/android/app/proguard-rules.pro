# JavaScript bridge methods are accessed by WebView through reflection.
-keepclassmembers class dz.tekhyat.n11.MainActivity$AndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
