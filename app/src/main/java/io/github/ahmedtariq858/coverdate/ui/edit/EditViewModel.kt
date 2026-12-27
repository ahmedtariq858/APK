package io.github.ahmedtariq858.coverdate.ui.edit

import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import io.github.ahmedtariq858.coverdate.data.PhotoStore
import io.github.ahmedtariq858.coverdate.domain.Category
import io.github.ahmedtariq858.coverdate.domain.DurationUnit
import io.github.ahmedtariq858.coverdate.domain.ExpiryCalculator
import io.github.ahmedtariq858.coverdate.domain.Item
import io.github.ahmedtariq858.coverdate.domain.ItemRepository
import io.github.ahmedtariq858.coverdate.domain.Money
import io.github.ahmedtariq858.coverdate.domain.SettingsRepository
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.time.LocalDate

/** What the user has typed so far. Dates are day numbers so the draft can be saved as text. */
@Serializable
data class Draft(
    val id: Long = 0,
    val name: String = "",
    val category: Category = Category.ELECTRONICS,
    val byLength: Boolean = true,
    val startDay: Long? = null,
    val endDay: Long? = null,
    val length: String = "12",
    val unit: DurationUnit = DurationUnit.MONTHS,
    val photos: List<String> = emptyList(),
    val reminders: Set<Int> = emptySet(),
    val brand: String = "",
    val shop: String = "",
    val price: String = "",
    val currency: String = "USD",
    val serial: String = "",
    val notes: String = "",
) {
    val start: LocalDate? get() = startDay?.let(LocalDate::ofEpochDay)

    private val lengthNumber: Int?
        get() = length.trim().toIntOrNull()?.takeIf { it in 1..ExpiryCalculator.MAX_LENGTH }

    val end: LocalDate?
        get() {
            if (!byLength) return endDay?.let(LocalDate::ofEpochDay)
            return ExpiryCalculator.lastDay(start ?: return null, lengthNumber ?: return null, unit)
        }

    fun problems(): Set<Problem> = buildSet {
        if (name.isBlank()) add(Problem.NAME)
        if (byLength) {
            if (start == null) add(Problem.START)
            if (lengthNumber == null) add(Problem.LENGTH)
        } else {
            val end = end
            val start = start
            if (end == null) add(Problem.END) else if (start != null && end < start) add(Problem.END_BEFORE_START)
        }
        if (price.isNotBlank() && Money.parse(price, currency) == null) add(Problem.PRICE)
    }

    fun toItem() = Item(
        id = id,
        name = name.trim(),
        category = category,
        expiryDate = checkNotNull(end),
        startDate = start,
        brand = brand.trim(),
        shop = shop.trim(),
        serialNumber = serial.trim(),
        notes = notes.trim(),
        priceMinor = Money.parse(price, currency),
        currency = currency,
        photos = photos,
        reminders = reminders,
    )

    companion object {
        fun from(item: Item, defaultCurrency: String): Draft {
            val currency = item.currency ?: defaultCurrency
            return Draft(
                id = item.id,
                name = item.name,
                category = item.category,
                byLength = false,
                startDay = item.startDate?.toEpochDay(),
                endDay = item.expiryDate.toEpochDay(),
                photos = item.photos,
                reminders = item.reminders,
                brand = item.brand,
                shop = item.shop,
                price = item.priceMinor?.let { Money.toInput(it, currency) }.orEmpty(),
                currency = currency,
                serial = item.serialNumber,
                notes = item.notes,
            )
        }
    }
}

enum class Problem { NAME, START, LENGTH, END, END_BEFORE_START, PRICE }

data class EditState(
    val draft: Draft? = null,
    val changed: Boolean = false,
    val problems: Set<Problem> = emptySet(),
    val busy: Boolean = false,
    val saveFailed: Boolean = false,
    val photoFailed: Boolean = false,
    val savedId: Long? = null,
)

class EditViewModel(
    private val itemId: Long,
    private val items: ItemRepository,
    private val settings: SettingsRepository,
    private val photoStore: PhotoStore,
    private val saved: SavedStateHandle,
    private val appScope: CoroutineScope,
    private val today: () -> LocalDate = LocalDate::now,
) : ViewModel() {
    private val _state = MutableStateFlow(EditState())
    val state: StateFlow<EditState> = _state.asStateFlow()

    /**
     * What the text boxes show. This changes at once, as Compose text boxes need: a flow can reach
     * the screen slightly later than the typing.
     */
    var liveDraft by mutableStateOf<Draft?>(null)
        private set

    private var original: Draft? = saved.get<String>(ORIGINAL)?.let { Json.decodeFromString(it) }

    init {
        val kept = saved.get<String>(DRAFT)?.let { Json.decodeFromString<Draft>(it) }
        if (kept != null && original != null) {
            // Android closed the app in the background: carry on where the user stopped.
            liveDraft = kept
            _state.value = EditState(kept, kept != original)
        } else {
            viewModelScope.launch {
                val prefs = settings.settings.first()
                val existing = if (itemId == 0L) null else items.get(itemId)
                val draft = existing?.let { Draft.from(it, prefs.currency) } ?: Draft(
                    startDay = today().toEpochDay(),
                    reminders = prefs.defaultReminders,
                    currency = prefs.currency,
                )
                original = draft
                saved[ORIGINAL] = Json.encodeToString(draft)
                setDraft(draft)
            }
        }
    }

    fun edit(change: (Draft) -> Draft) {
        val draft = _state.value.draft ?: return
        setDraft(change(draft))
    }

    private fun setDraft(draft: Draft) {
        liveDraft = draft
        saved[DRAFT] = Json.encodeToString(draft)
        _state.update {
            // Once errors are showing, keep them up to date while the user fixes them.
            val problems = if (it.problems.isEmpty()) emptySet() else draft.problems() intersect it.problems
            it.copy(draft = draft, changed = draft != original, problems = problems)
        }
    }

    fun setByLength(byLength: Boolean) = edit {
        // Switching to "I know the date" starts from the date already worked out.
        if (byLength) it.copy(byLength = true) else it.copy(endDay = it.end?.toEpochDay() ?: it.endDay, byLength = false)
    }

    /** Remembers the camera file, because Android may close the app while the camera is open. */
    fun newCameraPhoto(): Uri {
        val (file, uri) = photoStore.newCameraFile()
        saved[CAMERA_FILE] = file.path
        saved[CAMERA_URI] = uri.toString()
        return uri
    }

    fun onCameraResult(success: Boolean) {
        val file = saved.get<String>(CAMERA_FILE)?.let(::File)
        val uri = saved.get<String>(CAMERA_URI)?.let(Uri::parse)
        saved[CAMERA_FILE] = null
        saved[CAMERA_URI] = null
        if (success && uri != null) addPhotos(listOf(uri)) { file?.delete() } else file?.delete()
    }

    fun addPhotos(uris: List<Uri>, after: () -> Unit = {}) {
        viewModelScope.launch {
            _state.update { it.copy(busy = true, photoFailed = false) }
            // The draft may still be loading if the app was restarted behind the camera.
            _state.first { it.draft != null }
            for (uri in uris) {
                if ((_state.value.draft?.photos?.size ?: 0) >= Item.MAX_PHOTOS) break
                try {
                    val name = photoStore.import(uri)
                    edit { it.copy(photos = it.photos + name) }
                } catch (e: CancellationException) {
                    throw e
                } catch (_: Exception) {
                    _state.update { it.copy(photoFailed = true) }
                } catch (_: OutOfMemoryError) {
                    _state.update { it.copy(photoFailed = true) }
                }
            }
            after()
            _state.update { it.copy(busy = false) }
        }
    }

    fun photoMessageShown() = _state.update { it.copy(photoFailed = false) }

    fun save() {
        val draft = _state.value.draft ?: return
        if (_state.value.busy || _state.value.savedId != null) return
        val problems = draft.problems()
        if (problems.isNotEmpty()) {
            _state.update { it.copy(problems = problems) }
            return
        }
        _state.update { it.copy(busy = true, saveFailed = false) }
        viewModelScope.launch {
            try {
                val id = items.save(draft.toItem())
                _state.update { it.copy(busy = false, savedId = id) }
            } catch (e: CancellationException) {
                throw e
            } catch (_: Exception) {
                _state.update { it.copy(busy = false, saveFailed = true) }
            }
        }
    }

    /** Leaves without saving and removes photos that were only part of this draft. */
    fun discard() = deletePhotos(addedPhotos())

    private fun addedPhotos(): Set<String> =
        _state.value.draft?.photos.orEmpty().toSet() - original?.photos.orEmpty().toSet()

    private fun deletePhotos(names: Set<String>) {
        if (names.isNotEmpty()) appScope.launch { photoStore.delete(names) }
    }

    private companion object {
        const val DRAFT = "draft"
        const val ORIGINAL = "original"
        const val CAMERA_FILE = "camera_file"
        const val CAMERA_URI = "camera_uri"
    }
}
