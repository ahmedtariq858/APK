package com.guesttally.app.ui

import android.app.Application
import android.content.Context
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.lifecycle.ViewModel
import com.guesttally.app.domain.GuestCsv
import com.guesttally.app.domain.GuestCsvException
import com.guesttally.app.domain.GuestCsvException.Reason
import com.guesttally.app.domain.GuestImport
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.PlanRepository
import com.guesttally.app.files.FileKind
import com.guesttally.app.files.GuestFiles
import com.guesttally.app.files.ReportPainter
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileNotFoundException
import java.io.InputStream
import java.io.OutputStream
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.Charset
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

sealed interface FileResult {
    data object Saved : FileResult
    data object Failed : FileResult
    class Share(val uri: Uri, val kind: FileKind) : FileResult

    /** Read and checked, but nothing is added until the user agrees. */
    class Preview(val planId: Long, val import: GuestImport) : FileResult
    class Imported(val families: Int) : FileResult

    /** [reason] is null when the file could not be opened. */
    class BadFile(val reason: Reason?) : FileResult
}

data class FilesState(val busy: Boolean = false, val result: FileResult? = null)

/** Makes PDF and CSV files, and reads guests from a CSV file. */
class FilesViewModel(private val app: Application, private val plans: PlanRepository, private val appScope: CoroutineScope) : ViewModel() {
    private val _state = MutableStateFlow(FilesState())
    val state = _state.asStateFlow()

    fun resultShown() {
        _state.value = _state.value.copy(result = null)
    }

    /** [context] is the screen, because it knows the language chosen in the app. */
    fun save(context: Context, kind: FileKind, details: PlanDetails, target: Uri) = run {
        (app.contentResolver.openOutputStream(target, "wt") ?: throw FileNotFoundException()).use { write(context, kind, details, it) }
        FileResult.Saved
    }

    fun share(context: Context, kind: FileKind, details: PlanDetails) = run {
        clearShared(app)
        val folder = sharedFolder(app).apply { mkdirs() }
        val file = File(folder, GuestFiles.fileName(context, kind, details.plan.name))
        file.outputStream().use { write(context, kind, details, it) }
        FileResult.Share(FileProvider.getUriForFile(app, app.packageName + ".files", file), kind)
    }

    fun read(context: Context, details: PlanDetails, source: Uri) = run {
        try {
            val bytes = (app.contentResolver.openInputStream(source) ?: throw FileNotFoundException()).use(::readLimited)
            FileResult.Preview(details.plan.id, GuestCsv.read(decode(bytes), details, GuestFiles(context).allWords()))
        } catch (e: GuestCsvException) {
            FileResult.BadFile(e.reason)
        } catch (_: Exception) {
            // The file may live in any app, so any kind of failure is possible here.
            FileResult.BadFile(null)
        }
    }

    fun add(preview: FileResult.Preview) = run {
        plans.addHouseholds(preview.planId, preview.import.households)
        FileResult.Imported(preview.import.households.size)
    }

    private fun write(context: Context, kind: FileKind, details: PlanDetails, out: OutputStream) {
        val files = GuestFiles(context)
        // Built in memory first, so a problem here never leaves a half-written file.
        val bytes = if (kind == FileKind.SPREADSHEET) {
            GuestCsv.write(details, files.words()).toByteArray()
        } else {
            ByteArrayOutputStream().also { ReportPainter.writePdf(context, files.report(kind, details), it) }.toByteArray()
        }
        out.write(bytes)
    }

    private fun run(work: suspend () -> FileResult) {
        if (_state.value.busy) return
        _state.value = FilesState(busy = true)
        appScope.launch {
            val result = try {
                withContext(Dispatchers.IO) { work() }
            } catch (_: Exception) {
                FileResult.Failed
            }
            _state.value = FilesState(result = result)
        }
    }

    companion object {
        private const val MAX_BYTES = 5 * 1024 * 1024
        private fun sharedFolder(app: Context) = File(app.cacheDir, "shared")

        /** Shared files hold guest names, so old ones are not kept. */
        fun clearShared(app: Context) {
            sharedFolder(app).deleteRecursively()
        }

        private fun readLimited(input: InputStream): ByteArray {
            val out = ByteArrayOutputStream()
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) return out.toByteArray()
                if (out.size() + count > MAX_BYTES) throw GuestCsvException(Reason.TOO_LARGE)
                out.write(buffer, 0, count)
            }
        }

        /** Refuses Excel workbooks and other files that are not plain text, instead of importing nonsense names. */
        fun decode(bytes: ByteArray): String {
            val charset: Charset = when {
                bytes.size >= 2 && bytes[0] == 0xFF.toByte() && bytes[1] == 0xFE.toByte() -> Charsets.UTF_16
                bytes.size >= 2 && bytes[0] == 0xFE.toByte() && bytes[1] == 0xFF.toByte() -> Charsets.UTF_16
                else -> Charsets.UTF_8
            }
            val text = try {
                charset.newDecoder().decode(ByteBuffer.wrap(bytes)).toString()
            } catch (_: CharacterCodingException) {
                throw GuestCsvException(Reason.NOT_TEXT)
            }
            if (text.startsWith("PK") || '\u0000' in text) throw GuestCsvException(Reason.NOT_TEXT)
            return text
        }
    }
}
