package io.github.ahmedtariq858.coverdate.ui.info

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.colorResource
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringArrayResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.BuildConfig
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.ui.components.InfoBox
import io.github.ahmedtariq858.coverdate.ui.components.LinkRow
import io.github.ahmedtariq858.coverdate.ui.components.PlainScreen
import io.github.ahmedtariq858.coverdate.ui.components.SectionTitle

@Composable
fun HelpScreen(onBack: () -> Unit) = PlainScreen(R.string.help, onBack) {
    val answers = stringArrayResource(R.array.help_answers)
    stringArrayResource(R.array.help_questions).forEachIndexed { index, question ->
        Expandable(question) { Text(answers[index], color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
    SectionTitle(stringResource(R.string.still_stuck))
    Contact()
}

@Composable
private fun Contact() {
    val links = LocalUriHandler.current
    // The address is on the screen, so a phone without a browser or email app can still use it.
    fun open(address: String) {
        try {
            links.openUri(address)
        } catch (_: IllegalArgumentException) {
        }
    }
    val email = stringResource(R.string.support_email)
    val online = stringResource(R.string.issues_url)
    Text(stringResource(R.string.contact_text))
    if (email.isNotEmpty()) LinkRow(stringResource(R.string.contact_email), { open("mailto:$email") }, subtitle = email)
    LinkRow(stringResource(R.string.contact_online), { open(online) }, subtitle = online.removePrefix("https://"))
}

@Composable
private fun Expandable(title: String, content: @Composable () -> Unit) {
    var open by rememberSaveable(title) { mutableStateOf(false) }
    Row(
        Modifier.fillMaxWidth().clickable { open = !open }.heightIn(min = 52.dp).padding(vertical = 8.dp),
        Arrangement.spacedBy(10.dp),
        Alignment.CenterVertically,
    ) {
        Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
        Icon(painterResource(R.drawable.ic_next), null, Modifier.rotate(if (open) -90f else 90f))
    }
    if (open) Box(Modifier.padding(bottom = 14.dp)) { content() }
    HorizontalDivider()
}

@Composable
fun PrivacyScreen(onBack: () -> Unit) = PlainScreen(R.string.privacy, onBack) {
    InfoBox(stringResource(R.string.privacy_date))
    val texts = stringArrayResource(R.array.privacy_texts)
    stringArrayResource(R.array.privacy_titles).forEachIndexed { index, title ->
        SectionTitle(title)
        Text(texts[index])
    }
    SectionTitle(stringResource(R.string.contact))
    Contact()
}

@Composable
fun AboutScreen(onLicences: () -> Unit, onBack: () -> Unit) = PlainScreen(R.string.about, onBack) {
    Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier.size(96.dp).clip(RoundedCornerShape(22.dp)).background(colorResource(R.color.cobalt)),
            Alignment.Center,
        ) {
            Image(painterResource(R.drawable.ic_launcher_foreground), null, Modifier.requiredSize(144.dp))
        }
        Text(stringResource(R.string.app_name), Modifier.padding(top = 12.dp), style = MaterialTheme.typography.titleLarge)
        Text(
            stringResource(R.string.version, BuildConfig.VERSION_NAME),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
    Text(stringResource(R.string.about_text))
    Text(stringResource(R.string.about_disclaimer), Modifier.padding(vertical = 12.dp))
    LinkRow(stringResource(R.string.licences), onLicences)
}

@Composable
fun LicencesScreen(onBack: () -> Unit) = PlainScreen(R.string.licences, onBack) {
    LicenceText(R.string.licences_apache, R.raw.licence_apache)
    LicenceText(R.string.licences_ofl, R.raw.licence_ofl)
}

@Composable
private fun LicenceText(title: Int, file: Int) {
    val resources = LocalResources.current
    Expandable(stringResource(title)) {
        val text = remember(file) { resources.openRawResource(file).bufferedReader().use { it.readText() } }
        Text(text, style = MaterialTheme.typography.bodySmall)
    }
}
