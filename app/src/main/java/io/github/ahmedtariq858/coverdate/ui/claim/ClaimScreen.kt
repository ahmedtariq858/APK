package io.github.ahmedtariq858.coverdate.ui.claim

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import io.github.ahmedtariq858.coverdate.R
import io.github.ahmedtariq858.coverdate.data.ClaimPack
import io.github.ahmedtariq858.coverdate.data.PhotoStore
import io.github.ahmedtariq858.coverdate.data.claimLines
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.ui.components.IconAction
import io.github.ahmedtariq858.coverdate.ui.components.StoredPhoto
import io.github.ahmedtariq858.coverdate.ui.components.photoShape
import io.github.ahmedtariq858.coverdate.ui.components.readableWidth
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ShareState(val busy: Boolean = false, val ready: Uri? = null, val failed: Boolean = false)

class ClaimViewModel(private val claimPack: ClaimPack) : ViewModel() {
    private val _state = MutableStateFlow(ShareState())
    val state: StateFlow<ShareState> = _state

    fun create(item: Item) {
        if (_state.value.busy) return
        _state.value = ShareState(busy = true)
        viewModelScope.launch {
            _state.value = try {
                ShareState(ready = claimPack.create(item))
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                ShareState(failed = true)
            } catch (_: OutOfMemoryError) {
                ShareState(failed = true)
            }
        }
    }

    fun shared() = _state.update { it.copy(ready = null) }
    fun fail() = _state.update { it.copy(ready = null, failed = true) }
    fun messageShown() = _state.update { it.copy(failed = false) }
}

@Composable
fun ClaimScreen(item: Item?, viewModel: ClaimViewModel, photoStore: PhotoStore, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val snackbar = remember { SnackbarHostState() }
    val context = LocalContext.current
    val failed = stringResource(R.string.claim_failed)

    LaunchedEffect(state.ready) {
        val uri = state.ready ?: return@LaunchedEffect
        if (sharePdf(context, uri)) viewModel.shared() else viewModel.fail()
    }
    LaunchedEffect(state.failed) {
        if (!state.failed) return@LaunchedEffect
        snackbar.showSnackbar(failed)
        viewModel.messageShown()
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.claim_pack)) },
                navigationIcon = { IconAction(R.drawable.ic_back, R.string.back, onClick = onBack) },
            )
        },
        bottomBar = {
            if (item != null) {
                Box(Modifier.fillMaxWidth().navigationBarsPadding(), Alignment.Center) {
                    Button(
                        { viewModel.create(item) },
                        Modifier.readableWidth().padding(16.dp, 10.dp).heightIn(min = 48.dp),
                        enabled = !state.busy,
                    ) { Text(stringResource(if (state.busy) R.string.working else R.string.share_pdf)) }
                }
            }
        },
        snackbarHost = { SnackbarHost(snackbar) },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding), Alignment.TopCenter) {
            if (item != null) {
                Column(Modifier.readableWidth().verticalScroll(rememberScrollState()).padding(16.dp, 4.dp, 16.dp, 24.dp)) {
                    Contents(item, photoStore)
                    Text(
                        stringResource(R.string.claim_note),
                        Modifier.padding(top = 14.dp),
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            }
        }
    }
}

/** Shows what the PDF contains. */
@Composable
private fun Contents(item: Item, photoStore: PhotoStore) {
    val resources = LocalResources.current
    Surface(
        Modifier.fillMaxWidth(),
        RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Column(Modifier.padding(18.dp), Arrangement.spacedBy(12.dp)) {
            Column {
                Text(item.name, Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)
                Text(stringResource(R.string.claim_subtitle))
            }
            claimLines(item, resources).forEach { (label, value) ->
                Column(Modifier.semantics(mergeDescendants = true) { }) {
                    Text(
                        label,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    Text(value, style = MaterialTheme.typography.titleMedium)
                }
            }
            if (item.photos.isEmpty()) {
                Text(stringResource(R.string.claim_no_photos))
            } else {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    item.photos.forEachIndexed { index, name ->
                        StoredPhoto(
                            photoStore,
                            name,
                            stringResource(R.string.photo_number, index + 1, item.photos.size),
                            Modifier.size(84.dp, 104.dp).photoShape(),
                        )
                    }
                }
            }
        }
    }
}

/** Opens Android's share sheet. The chosen app may read this one file and nothing else. */
private fun sharePdf(context: Context, uri: Uri): Boolean {
    val send = Intent(Intent.ACTION_SEND)
        .setType("application/pdf")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    send.clipData = ClipData.newRawUri(null, uri)
    return try {
        context.startActivity(Intent.createChooser(send, null))
        true
    } catch (_: ActivityNotFoundException) {
        false
    }
}
