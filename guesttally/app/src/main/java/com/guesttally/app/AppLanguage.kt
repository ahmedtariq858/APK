package com.guesttally.app

import android.app.Activity
import android.app.LocaleManager
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.os.LocaleList
import androidx.core.content.edit
import java.util.Locale

/**
 * The app's own language choice. Android 13 and newer remember it themselves and also list it in the
 * phone settings. Older versions need it saved here and applied each time a screen is created.
 */
object AppLanguage {
    private const val FILE = "language"
    private const val KEY = "tag"

    /** "en", "bn", or null to follow the phone. */
    fun current(context: Context): String? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.getSystemService(LocaleManager::class.java).applicationLocales.takeIf { !it.isEmpty }?.get(0)?.language
        } else {
            saved(context)
        }

    fun set(activity: Activity, tag: String?) {
        if (current(activity) == tag) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.getSystemService(LocaleManager::class.java).applicationLocales =
                if (tag == null) LocaleList.getEmptyLocaleList() else LocaleList.forLanguageTags(tag)
        } else {
            // Written at once, because the screen reads it again straight away.
            activity.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit(commit = true) { putString(KEY, tag) }
            activity.recreate()
        }
    }

    fun wrap(base: Context): Context {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) return base
        val tag = saved(base) ?: return base
        // Only the language is overridden. Zero means "keep the phone's own text size".
        val config = Configuration().apply {
            fontScale = 0f
            setLocales(LocaleList(Locale.forLanguageTag(tag)))
        }
        return base.createConfigurationContext(config)
    }

    private fun saved(context: Context) = context.getSharedPreferences(FILE, Context.MODE_PRIVATE).getString(KEY, null)
}
