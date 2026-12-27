package io.github.ahmedtariq858.coverdate

import android.content.Context
import androidx.core.text.HtmlCompat
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.File

@RunWith(RobolectricTestRunner::class)
@Config(application = TestApp::class)
class PrivacyPolicyTest {
    private val context: Context = ApplicationProvider.getApplicationContext()

    /** If this fails, run: python3 tools/make_privacy_page.py */
    @Test fun webPageSaysTheSameAsTheApp() {
        val body = File("../docs/privacy/index.html").readText().substringAfter("<body>")
        val page = HtmlCompat.fromHtml(body, HtmlCompat.FROM_HTML_MODE_LEGACY).toString()
        val titles = context.resources.getStringArray(R.array.privacy_titles)
        val texts = context.resources.getStringArray(R.array.privacy_texts)
        assertEquals(titles.size, texts.size)
        val other = listOf(R.string.privacy_date, R.string.contact_text, R.string.support_email, R.string.issues_url)
        for (text in titles.toList() + texts + other.map(context::getString)) {
            assertTrue("Missing from the web page: $text", text in page)
        }
    }

    /** The policy says there is no internet permission, so a library must never add one. */
    @Test fun appHasOnlyThePermissionsThePolicyExplains() {
        val info = context.packageManager.getPackageInfo(context.packageName, android.content.pm.PackageManager.GET_PERMISSIONS)
        val permissions = info.requestedPermissions.orEmpty().filter { it.startsWith("android.permission.") }.toSet()
        val expected = setOf("POST_NOTIFICATIONS", "USE_BIOMETRIC", "WAKE_LOCK", "RECEIVE_BOOT_COMPLETED")
        assertEquals(expected.map { "android.permission.$it" }.toSet(), permissions)
    }
}
