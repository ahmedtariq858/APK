package com.guesttally.app

import android.content.Context
import android.content.pm.PackageManager
import androidx.test.core.app.ApplicationProvider
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class AppTest {
    private val context: Context = ApplicationProvider.getApplicationContext()

    /** The privacy text promises this, so a library must never add a permission unnoticed. */
    @Test fun appAsksForNoPermissions() {
        val info = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
        // AndroidX adds one private permission of the app's own, which gives access to nothing.
        assertEquals(emptyList<String>(), info.requestedPermissions.orEmpty().filterNot { it.startsWith(context.packageName) })
    }

    /** If this fails, run: python3 tools/make_strings.py */
    @Test fun bothLanguagesHaveTheSameTexts() {
        fun keys(folder: String) = Regex("name=\"(\\w+)\"").findAll(File("src/main/res/$folder/strings.xml").readText()).map { it.groupValues[1] }.toList()
        assertTrue(keys("values").size > 250)
        assertEquals(keys("values"), keys("values-bn"))
        val source = File("../tools/strings.txt").readLines().filter { it.isNotEmpty() && !it.startsWith("#") }.map { it.removePrefix("*").substringBefore("|") }
        assertEquals(source, keys("values"))
    }
}
