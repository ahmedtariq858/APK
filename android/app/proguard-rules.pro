# Keep the JavaScript bridge methods called from the guest screen.
-keepclassmembers class com.atithitv.launcher.Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
