package com.guesttally.app.data

import com.guesttally.app.domain.BackupException
import com.guesttally.app.domain.BackupException.Reason
import com.guesttally.app.domain.BackupRepository
import com.guesttally.app.domain.Cost
import com.guesttally.app.domain.CostCategory
import com.guesttally.app.domain.EventFunction
import com.guesttally.app.domain.Gift
import com.guesttally.app.domain.Group
import com.guesttally.app.domain.Household
import com.guesttally.app.domain.Invitation
import com.guesttally.app.domain.MAX_NAME
import com.guesttally.app.domain.MAX_PEOPLE
import com.guesttally.app.domain.MAX_SEATS
import com.guesttally.app.domain.Numbers
import com.guesttally.app.domain.Payment
import com.guesttally.app.domain.Plan
import com.guesttally.app.domain.PlanDetails
import com.guesttally.app.domain.PlanRepository
import com.guesttally.app.domain.PlanType
import com.guesttally.app.domain.Reply
import com.guesttally.app.domain.Seating
import com.guesttally.app.domain.SeatingTable
import com.guesttally.app.domain.Side
import com.guesttally.app.domain.Task
import java.io.ByteArrayOutputStream
import java.io.EOFException
import java.io.InputStream
import java.io.OutputStream
import java.time.LocalDate
import java.util.zip.ZipEntry
import java.util.zip.ZipException
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable private data class Manifest(val app: String, val formatVersion: Int)
@Serializable private data class BackupData(val plans: List<PlanDto>)

@Serializable
private data class PlanDto(
    val name: String,
    val type: String,
    val currency: String,
    val budgetMinor: Long? = null,
    val createdAt: Long = 0,
    val functions: List<FunctionDto>,
    val households: List<HouseholdDto> = emptyList(),
    val tables: List<TableDto> = emptyList(),
    val seatings: List<SeatingDto> = emptyList(),
    val costs: List<CostDto> = emptyList(),
    val tasks: List<TaskDto> = emptyList(),
    val gifts: List<GiftDto> = emptyList(),
)

@Serializable
private data class FunctionDto(
    val id: Long, val name: String, val date: String? = null, val startMinute: Int? = null, val venue: String = "", val position: Int = 0,
)

@Serializable
private data class HouseholdDto(
    val id: Long, val name: String, val group: String, val side: String, val adults: Int, val children: Int = 0,
    val phone: String = "", val notes: String = "", val invitations: List<InvitationDto> = emptyList(),
)

@Serializable
private data class InvitationDto(
    val functionId: Long, val adults: Int, val children: Int, val reply: String, val comingAdults: Int = 0, val comingChildren: Int = 0,
)

@Serializable private data class TableDto(val id: Long, val functionId: Long, val number: Int, val seats: Int)
@Serializable private data class SeatingDto(val tableId: Long, val householdId: Long, val people: Int)
@Serializable private data class PaymentDto(val amountMinor: Long, val paidOn: String)
@Serializable
private data class GiftDto(
    val householdId: Long? = null, val giver: String, val what: String = "", val amountMinor: Long? = null, val thanked: Boolean = false,
)

@Serializable private data class TaskDto(val title: String, val dueDate: String? = null, val done: Boolean = false)

@Serializable
private data class CostDto(
    val name: String, val category: String, val estimatedMinor: Long, val actualMinor: Long? = null, val dueDate: String? = null,
    val payments: List<PaymentDto> = emptyList(),
)

/** Writes and reads the backup ZIP: manifest.json and data.json. */
class ZipBackupRepository(
    private val plans: PlanRepository,
    private val maxBytes: Int = 50 * 1024 * 1024,
) : BackupRepository {
    private val json = Json { ignoreUnknownKeys = true }

    override suspend fun export(open: () -> OutputStream) = withContext(Dispatchers.IO) {
        // Built in memory first, so a problem here never leaves a half-written file.
        val manifest = json.encodeToString(Manifest(APP, FORMAT_VERSION)).toByteArray()
        val data = json.encodeToString(BackupData(plans.getAll().map { it.toDto() })).toByteArray()
        ZipOutputStream(open().buffered()).use { zip ->
            zip.putNextEntry(ZipEntry(MANIFEST))
            zip.write(manifest)
            zip.putNextEntry(ZipEntry(DATA))
            zip.write(data)
        }
    }

    override suspend fun restore(open: () -> InputStream): Int = withContext(Dispatchers.IO) {
        val restored = read(open)
        plans.replaceAll(restored)
        restored.size
    }

    private fun read(open: () -> InputStream): List<PlanDetails> {
        try {
            val files = unzip(open)
            val manifest = json.decodeFromString<Manifest>(files[MANIFEST] ?: throw BackupException(Reason.NOT_A_BACKUP))
            if (manifest.app != APP) throw BackupException(Reason.NOT_A_BACKUP)
            if (manifest.formatVersion > FORMAT_VERSION) throw BackupException(Reason.TOO_NEW)
            return json.decodeFromString<BackupData>(files[DATA] ?: throw BackupException(Reason.DAMAGED)).plans.map { it.toDetails() }
        } catch (e: ZipException) {
            throw BackupException(Reason.DAMAGED, e)
        } catch (e: EOFException) {
            throw BackupException(Reason.DAMAGED, e)
        } catch (e: IllegalArgumentException) {
            // Broken JSON, a wrong link, or a value outside the allowed range.
            throw BackupException(Reason.DAMAGED, e)
        } catch (e: java.time.DateTimeException) {
            throw BackupException(Reason.DAMAGED, e)
        }
    }

    /** Reads only the two expected files into memory. Nothing is written to the phone. */
    private fun unzip(open: () -> InputStream): Map<String, String> {
        val files = mutableMapOf<String, String>()
        var total = 0
        var entries = 0
        ZipInputStream(open().buffered()).use { zip ->
            while (true) {
                val entry = zip.nextEntry ?: break
                if (++entries > MAX_ENTRIES) throw BackupException(Reason.TOO_LARGE)
                val out = ByteArrayOutputStream()
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val count = zip.read(buffer)
                    if (count < 0) break
                    total += count
                    if (total > maxBytes) throw BackupException(Reason.TOO_LARGE)
                    if (entry.name == MANIFEST || entry.name == DATA) out.write(buffer, 0, count)
                }
                if (entry.name == MANIFEST || entry.name == DATA) files[entry.name] = out.toString("UTF-8")
            }
        }
        if (entries == 0) throw BackupException(Reason.NOT_A_BACKUP)
        return files
    }

    private fun PlanDetails.toDto() = PlanDto(
        plan.name, plan.type.name, plan.currency, plan.budgetMinor, plan.createdAt,
        functions.map { FunctionDto(it.id, it.name, it.date?.toString(), it.startMinute, it.venue, it.position) },
        households.map { h ->
            HouseholdDto(
                h.id, h.name, h.group.name, h.side.name, h.adults, h.children, h.phone, h.notes,
                h.invitations.map { InvitationDto(it.functionId, it.adults, it.children, it.reply.name, it.comingAdults, it.comingChildren) },
            )
        },
        tables.map { TableDto(it.id, it.functionId, it.number, it.seats) },
        seatings.map { SeatingDto(it.tableId, it.householdId, it.people) },
        costs.map { c ->
            CostDto(
                c.name, c.category.name, c.estimatedMinor, c.actualMinor, c.dueDate?.toString(),
                c.payments.map { PaymentDto(it.amountMinor, it.paidOn.toString()) },
            )
        },
        tasks.map { TaskDto(it.title, it.dueDate?.toString(), it.done) },
        gifts.map { GiftDto(it.householdId, it.giver, it.what, it.amountMinor, it.thanked) },
    )

    private fun PlanDto.toDetails(): PlanDetails {
        val functionIds = functions.map { it.id }.toSet()
        require(functions.isNotEmpty() && functionIds.size == functions.size)
        require(households.distinctBy { it.id }.size == households.size && tables.distinctBy { it.id }.size == tables.size)
        val guests = households.map { h ->
            require(h.invitations.all { it.functionId in functionIds } && h.invitations.distinctBy { it.functionId }.size == h.invitations.size)
            Household(
                h.id, name(h.name), code(h.group, Group.OTHER), code(h.side, Side.BOTH), people(h.adults), people(h.children), h.phone, h.notes,
                h.invitations.map {
                    Invitation(
                        it.functionId, people(it.adults), people(it.children), code(it.reply, Reply.NOT_SENT),
                        people(it.comingAdults), people(it.comingChildren),
                    )
                },
            )
        }
        val byId = guests.associateBy { it.id }
        val tableById = tables.associateBy { it.id }
        val seats = seatings.map {
            val functionId = requireNotNull(tableById[it.tableId]).functionId
            requireNotNull(byId[it.householdId]?.invitation(functionId))
            require(it.people in 1..MAX_PEOPLE)
            Seating(it.tableId, it.householdId, functionId, it.people)
        }
        require(seats.distinctBy { it.tableId to it.householdId }.size == seats.size)
        seats.groupBy { it.householdId to it.functionId }.forEach { (key, list) ->
            require(list.sumOf { it.people } <= byId.getValue(key.first).invitation(key.second)!!.expected)
        }
        return PlanDetails(
            Plan(0, name(name), code(type, PlanType.OTHER), currency.takeIf { it in Numbers.CURRENCIES } ?: "BDT", budgetMinor?.let(::money), createdAt),
            functions.map {
                require(it.startMinute == null || it.startMinute in 0 until 24 * 60)
                EventFunction(it.id, name(it.name), date(it.date), it.startMinute, it.venue, it.position)
            },
            guests,
            tables.map {
                require(it.functionId in functionIds && it.seats in 1..MAX_SEATS)
                SeatingTable(it.id, it.functionId, it.number, it.seats)
            },
            seats,
            costs.map { c ->
                Cost(
                    0, name(c.name), code(c.category, CostCategory.OTHER), money(c.estimatedMinor), c.actualMinor?.let(::money), date(c.dueDate),
                    c.payments.map { Payment(0, money(it.amountMinor), LocalDate.parse(it.paidOn)) },
                )
            },
            tasks.map { Task(0, name(it.title), date(it.dueDate), it.done) },
            gifts.map {
                require(it.householdId == null || it.householdId in byId)
                Gift(0, it.householdId, name(it.giver), it.what.trim().take(MAX_NAME), it.amountMinor?.let(::money), it.thanked)
            },
        )
    }

    private fun name(text: String) = text.trim().take(MAX_NAME).also { require(it.isNotEmpty()) }
    private fun people(count: Int) = count.also { require(it in 0..MAX_PEOPLE) }
    private fun money(minor: Long) = minor.also { require(it in 0..Numbers.MAX_MINOR) }
    private fun date(text: String?) = text?.let(LocalDate::parse)
    private inline fun <reified T : Enum<T>> code(name: String, fallback: T): T = enumValues<T>().find { it.name == name } ?: fallback

    private companion object {
        const val APP = "guesttally"
        // 2 added gifts. Files from version 1 can still be read.
        const val FORMAT_VERSION = 2
        const val MANIFEST = "manifest.json"
        const val DATA = "data.json"
        const val MAX_ENTRIES = 100
    }
}
