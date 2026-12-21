package com.khatabondhu.mess

import android.content.Context
import android.os.Build

object BuildConfigInfo {
    fun versionName(ctx: Context): String = try {
        val info = if (Build.VERSION.SDK_INT >= 33)
            ctx.packageManager.getPackageInfo(ctx.packageName, android.content.pm.PackageManager.PackageInfoFlags.of(0))
        else @Suppress("DEPRECATION") ctx.packageManager.getPackageInfo(ctx.packageName, 0)
        info.versionName ?: "1.0"
    } catch (e: Exception) { "1.0" }
}
