package io.github.ahmedtariq858.coverdate.ui.onboarding

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.ui.components.readableWidth
import kotlinx.coroutines.launch

private data class Page(val art: Int, val title: Int, val text: Int)

private val pages = listOf(
    Page(R.drawable.art_receipt, R.string.onboarding_title_1, R.string.onboarding_text_1),
    Page(R.drawable.art_private, R.string.onboarding_title_2, R.string.onboarding_text_2),
)

@Composable
fun OnboardingScreen(onDone: () -> Unit) {
    val pager = rememberPagerState { pages.size }
    val scope = rememberCoroutineScope()
    val last = pager.currentPage == pages.lastIndex
    Scaffold { padding ->
        Column(Modifier.fillMaxSize().padding(padding), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(Modifier.fillMaxWidth().height(56.dp).padding(horizontal = 8.dp), Arrangement.End) {
                if (!last) TextButton(onDone) { Text(stringResource(R.string.skip)) }
            }
            HorizontalPager(pager, Modifier.weight(1f)) { index ->
                val page = pages[index]
                Column(
                    Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 28.dp),
                    Arrangement.Center,
                    Alignment.CenterHorizontally,
                ) {
                    Image(painterResource(page.art), null, Modifier.size(230.dp, 210.dp))
                    Text(
                        stringResource(page.title),
                        Modifier.padding(top = 26.dp, bottom = 10.dp),
                        style = MaterialTheme.typography.headlineMedium,
                        textAlign = TextAlign.Center,
                    )
                    Text(
                        stringResource(page.text),
                        Modifier.readableWidth(),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center,
                    )
                }
            }
            Row(Modifier.padding(8.dp), Arrangement.spacedBy(8.dp)) {
                pages.indices.forEach { index ->
                    val on = index == pager.currentPage
                    val color = if (on) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant
                    Box(Modifier.height(8.dp).width(if (on) 26.dp else 8.dp).background(color, CircleShape))
                }
            }
            Button(
                { if (last) onDone() else scope.launch { pager.animateScrollToPage(pager.currentPage + 1) } },
                Modifier.readableWidth().padding(16.dp, 12.dp, 16.dp, 20.dp).heightIn(min = 48.dp),
            ) { Text(stringResource(if (last) R.string.get_started else R.string.next)) }
        }
    }
}
