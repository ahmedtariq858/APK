package com.guesttally.app

import android.content.Context
import android.database.sqlite.SQLiteConstraintException
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.guesttally.app.data.RoomPlanRepository
import com.guesttally.app.data.ZipBackupRepository
import com.guesttally.app.data.db.AppDatabase
import com.guesttally.app.data.db.SeatingEntity
import com.guesttally.app.domain.*
import com.guesttally.app.domain.BackupException.Reason
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.time.LocalDate
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlin.random.Random
import kotlin.system.measureTimeMillis
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [26, 36])
class DataTest {
    private val context: Context = ApplicationProvider.getApplicationContext()
    private lateinit var db: AppDatabase
    private lateinit var repo: RoomPlanRepository
    private lateinit var backup: ZipBackupRepository
    private var plan = 0L
    private val day = LocalDate.of(2027, 2, 9)

    @Before fun setUp() = runBlocking {
        db = Room.inMemoryDatabaseBuilder(context, AppDatabase::class.java).build()
        repo = RoomPlanRepository(db)
        backup = ZipBackupRepository(repo)
        plan = repo.createPlan(
            Plan(name = "Rahim & Sara", type = PlanType.WEDDING, currency = "BDT", createdAt = 5),
            listOf(EventFunction(name = "Holud", date = day, startMinute = 1080), EventFunction(name = "Wedding"), EventFunction(name = "Bou bhat")), emptyList(),
        )
    }

    @After fun tearDown() = db.close()

    private suspend fun now() = repo.get(plan)!!
    private suspend fun functions() = now().functions.map { it.id }
    private suspend fun guests(id: Long) = now().households.single { it.id == id }
    private suspend fun add(name: String = "Karim", adults: Int = 4, children: Int = 2, to: Set<Long>? = null) =
        repo.saveHousehold(plan, Household(name = name, adults = adults, children = children), to ?: functions().toSet()).id

    @Test fun repliesAreSeparateForEachFunction() = runBlocking {
        val (holud, wedding, bouBhat) = functions()
        val id = add()
        repo.setReply(id, holud, Reply.COMING)
        repo.setReply(id, wedding, Reply.DECLINED)
        val g = guests(id)
        assertEquals(6, g.invitation(holud)!!.expected)
        assertEquals(0, g.invitation(wedding)!!.expected)
        assertEquals(Reply.NOT_SENT, g.invitation(bouBhat)!!.reply)
        assertEquals(Headcount(6, 6), now().headcount(holud))
        // Bringing more than invited is allowed. Nobody at all is not.
        assertTrue(repo.changeComing(id, holud, 3, 0))
        assertEquals(9, guests(id).invitation(holud)!!.expected)
        repeat(20) { repo.changeComing(id, holud, -1, -1) }
        assertEquals(1, guests(id).invitation(holud)!!.expected)
        assertFalse(repo.changeComing(id, holud, -9, -9))
    }

    @Test fun familySizeOnlyChangesWaitingInvitations() = runBlocking {
        val (holud, wedding, bouBhat) = functions()
        val id = add()
        repo.setReply(id, holud, Reply.COMING)
        repo.setReply(id, wedding, Reply.INVITED)
        val saved = repo.saveHousehold(plan, guests(id).copy(adults = 5, children = 0), setOf(holud, wedding, bouBhat))
        assertTrue(saved.sizeDiffers)
        assertEquals(6, guests(id).invitation(wedding)!!.invited)
        repo.updateWaitingInvitations(id)
        assertEquals(5, guests(id).invitation(wedding)!!.invited)
        assertEquals(5, guests(id).invitation(bouBhat)!!.invited)
        assertEquals(6, guests(id).invitation(holud)!!.expected)
        assertFalse(repo.saveHousehold(plan, guests(id), setOf(holud, wedding)).sizeDiffers)
        assertNull(guests(id).invitation(bouBhat))
        assertEquals(Reply.COMING, guests(id).invitation(holud)!!.reply)
    }

    @Test fun seatsNeverExceedPeopleAndAreGivenUp() = runBlocking {
        val (holud, wedding) = functions()
        val id = add()
        repo.addTables(holud, 2, 4)
        repo.addTables(wedding, 1, 10)
        val (a, b, c) = now().tables.map { it.id }.let { t -> now().tablesFor(holud).map { it.id } + now().tablesFor(wedding).map { it.id } }
        repo.place(a, id, 4)
        repo.place(b, id, 99)
        repo.place(c, id, 6)
        assertEquals(listOf(4, 2, 6), listOf(a, b, c).map { now().peopleAt(it) })
        repo.place(a, id, 1)
        assertEquals("already fully seated", 4, now().peopleAt(a))
        // Fewer people coming frees seats at the last table first, and only for this function.
        repo.setReply(id, holud, Reply.COMING)
        repo.changeComing(id, holud, 0, -2)
        assertEquals(listOf(4, 0, 6), listOf(a, b, c).map { now().peopleAt(it) })
        repo.changeComing(id, holud, -1, 0)
        assertEquals(3, now().peopleAt(a))
        repo.setReply(id, holud, Reply.DECLINED)
        assertEquals(listOf(0, 0, 6), listOf(a, b, c).map { now().peopleAt(it) })
        // A table may be over its limit, and a second placing adds up.
        repo.changeSeats(c, -99)
        assertEquals(1, now().tables.single { it.id == c }.seats)
        repo.unseat(c, id)
        repo.place(c, id, 2)
        repo.place(c, id, 2)
        assertEquals(4, now().peopleAt(c))
        assertEquals(2, now().unseated(wedding).single().people)
        repo.deleteTable(c)
        assertEquals(0, now().seatings.size)
        assertEquals(6, now().unseated(wedding).single().people)
    }

    @Test fun databaseRefusesASeatWithoutAnInvitation() = runBlocking {
        val (holud, wedding) = functions()
        val id = add(to = setOf(holud))
        repo.addTables(wedding, 1, 10)
        val table = now().tables.single().id
        repo.place(table, id, 2)
        assertEquals(0, now().seatings.size)
        for (function in listOf(wedding, holud)) {
            assertThrows(SQLiteConstraintException::class.java) {
                runBlocking { db.plans().insertSeatings(listOf(SeatingEntity(table, id, function, 2))) }
            }
        }
    }

    @Test fun deletingAFunctionKeepsGuestsCostsAndTasks() = runBlocking {
        val (holud, wedding, bouBhat) = functions()
        val id = add()
        repo.addTables(holud, 1, 10)
        repo.place(now().tables.single().id, id, 6)
        repo.saveCost(plan, Cost(name = "Food", category = CostCategory.FOOD, estimatedMinor = 100))
        repo.saveTask(plan, Task(title = "Call"))
        repo.deleteFunction(holud)
        val d = now()
        assertEquals(listOf(wedding, bouBhat), d.functions.map { it.id })
        assertEquals(listOf(1, 1, 1, 0, 0), listOf(d.households.size, d.costs.size, d.tasks.size, d.tables.size, d.seatings.size))
        repo.deleteFunction(wedding)
        repo.deleteFunction(bouBhat)
        assertEquals("the last function stays", listOf(bouBhat), functions())
        repo.deletePlan(plan)
        assertNull(repo.get(plan))
        assertEquals(emptyList<Plan>(), repo.plans.first())
        val left = db.openHelper.readableDatabase.query(
            "SELECT (SELECT COUNT(*) FROM households)+(SELECT COUNT(*) FROM invitations)+(SELECT COUNT(*) FROM costs)+(SELECT COUNT(*) FROM tasks)",
        ).use { it.moveToFirst(); it.getInt(0) }
        assertEquals(0, left)
    }

    @Test fun costsPaymentsAndTasksAreSaved() = runBlocking {
        repo.saveCost(plan, Cost(name = "Caterer", category = CostCategory.FOOD, estimatedMinor = 300_00, dueDate = day))
        val cost = now().costs.single()
        repo.addPayment(cost.id, 100_00, day)
        repo.addPayment(cost.id, 50_00, day.minusDays(1))
        repo.saveCost(plan, cost.copy(actualMinor = 400_00))
        assertEquals(250_00, now().totalOwed)
        assertEquals(listOf(50_00L, 100_00L), now().costs.single().payments.map { it.amountMinor })
        repo.deletePayment(now().costs.single().payments.first().id)
        assertEquals(300_00, now().totalOwed)
        repo.saveTask(plan, Task(title = "Call", dueDate = day))
        val task = now().tasks.single()
        repo.setTaskDone(task.id, true)
        assertEquals(task.copy(done = true), now().tasks.single())
        repo.deleteTask(task.id)
        repo.deleteCost(cost.id)
        assertEquals(0, now().tasks.size + now().costs.size)
    }

    private suspend fun export() = ByteArrayOutputStream().also { out -> backup.export { out } }.toByteArray()
    private suspend fun restore(bytes: ByteArray) = backup.restore { ByteArrayInputStream(bytes) }
    private fun zip(vararg files: Pair<String, String>) = ByteArrayOutputStream().also { out ->
        ZipOutputStream(out).use { z -> files.forEach { (n, t) -> z.putNextEntry(ZipEntry(n)); z.write(t.toByteArray()) } }
    }.toByteArray()

    /** The same plan with every ID replaced by its position, so two copies can be compared. */
    private fun PlanDetails.plain(): List<Any?> {
        val f = functions.map { it.id }; val h = households.map { it.id }; val t = tables.map { it.id }
        return listOf(
            plan.copy(id = 0), functions.map { it.copy(id = 0) },
            households.map { x -> x.copy(id = 0, invitations = x.invitations.map { it.copy(functionId = f.indexOf(it.functionId).toLong()) }.sortedBy { it.functionId }) },
            tables.map { it.copy(id = 0, functionId = f.indexOf(it.functionId).toLong()) },
            seatings.map { listOf(t.indexOf(it.tableId), h.indexOf(it.householdId), f.indexOf(it.functionId), it.people) }.toSet(),
            costs.map { c -> c.copy(id = 0, payments = c.payments.map { it.copy(id = 0) }) }, tasks.map { it.copy(id = 0) },
            gifts.map { it.copy(id = 0, householdId = it.householdId?.let(h::indexOf)?.toLong()) },
        )
    }

    @Test fun giftsFollowTheFamilyAndOutliveIt() = runBlocking {
        val id = add("Salam")
        repo.saveGift(plan, Gift(householdId = id, giver = "Salam", what = "Ring"))
        val gift = now().gifts.single()
        repo.saveHousehold(plan, guests(id).copy(name = "Uncle Salam"), functions().toSet())
        assertEquals("Uncle Salam", now().giverOf(gift))
        repo.setThanked(gift.id, true)
        repo.saveGift(plan, now().gifts.single().copy(amountMinor = 700))
        repo.deleteHousehold(id)
        assertEquals(Gift(gift.id, null, "Salam", "Ring", 700, true), now().gifts.single())
        assertEquals("Salam", now().giverOf(now().gifts.single()))
        repo.deleteGift(gift.id)
        assertEquals(emptyList<Gift>(), now().gifts)
        repo.saveGift(plan, Gift(giver = "X", what = "Y"))
        repo.deletePlan(plan)
        assertEquals(0, withContext(Dispatchers.IO) { db.query("SELECT * FROM gifts", null).use { it.count } })
    }

    /** Builds the 0.1.0 trial's database from its saved description, then opens it with today's app. */
    @Test fun trialDatabaseUpgradesWithEverythingInIt() = runBlocking {
        context.deleteDatabase("old.db")
        val old = context.openOrCreateDatabase("old.db", Context.MODE_PRIVATE, null)
        val schema = Json.parseToJsonElement(File("schemas/com.guesttally.app.data.db.AppDatabase/1.json").readText()).jsonObject["database"]!!.jsonObject
        for (table in schema["entities"]!!.jsonArray.map { it.jsonObject }) {
            val name = table["tableName"]!!.jsonPrimitive.content
            val sql = listOf(table) + table["indices"]?.jsonArray.orEmpty().map { it.jsonObject }
            sql.forEach { old.execSQL(it["createSql"]!!.jsonPrimitive.content.replace("\${TABLE_NAME}", name)) }
        }
        schema["setupQueries"]!!.jsonArray.forEach { old.execSQL(it.jsonPrimitive.content) }
        old.execSQL("INSERT INTO plans VALUES(1,'Trial','WEDDING','BDT',900,5)")
        old.execSQL("INSERT INTO functions VALUES(1,1,'Holud',20000,60,'Home',0)")
        old.execSQL("INSERT INTO households VALUES(7,1,'Karim','FAMILY','GROOM',4,2,'017','note')")
        old.execSQL("INSERT INTO invitations VALUES(1,7,4,2,'COMING',4,1)")
        old.execSQL("INSERT INTO seating_tables VALUES(1,1,1,10)")
        old.execSQL("INSERT INTO seatings VALUES(1,7,1,5)")
        old.execSQL("INSERT INTO costs VALUES(1,1,'Hall','VENUE',100,NULL,20001)")
        old.execSQL("INSERT INTO payments VALUES(1,1,40,19999)")
        old.execSQL("INSERT INTO tasks VALUES(1,1,'Cards',20002,1)")
        old.version = 1
        old.close()
        val new = Room.databaseBuilder(context, AppDatabase::class.java, "old.db").build()
        try {
            val after = RoomPlanRepository(new)
            val details = after.get(1)!!
            assertEquals(Household(7, "Karim", Group.FAMILY, Side.GROOM, 4, 2, "017", "note", listOf(Invitation(1, 4, 2, Reply.COMING, 4, 1))), details.households.single())
            assertEquals(5, details.peopleAt(1))
            assertEquals(60L, details.totalOwed)
            assertEquals(Task(1, "Cards", LocalDate.ofEpochDay(20002), true), details.tasks.single())
            after.saveGift(1, Gift(householdId = 7, giver = "Karim", what = "Ring"))
            assertEquals("Ring", after.get(1)!!.gifts.single().what)
        } finally {
            new.close()
        }
    }

    @Test fun backupsFromTheTrialStillWork() = runBlocking {
        for (name in listOf("english", "bangla")) {
            assertEquals(1, restore(File("../trial/example-event-$name.zip").readBytes()))
            val details = repo.getAll().single()
            assertTrue(details.households.size >= 10 && details.costs.isNotEmpty() && details.seatings.isNotEmpty())
            assertEquals(emptyList<Gift>(), details.gifts)
        }
    }

    @Test fun backupBringsEverythingBack() = runBlocking {
        val (holud, wedding) = functions()
        val a = add("করিম পরিবার")
        val b = add("Nadia \"N\" <Islam>", 1, 0, setOf(wedding))
        repo.setReply(a, holud, Reply.COMING); repo.changeComing(a, holud, 2, 0)
        repo.setReply(b, wedding, Reply.DECLINED)
        repo.addTables(holud, 2, 6)
        repo.place(now().tables[0].id, a, 5); repo.place(now().tables[1].id, a, 3)
        repo.setBudget(plan, 800_000_00)
        repo.saveCost(plan, Cost(name = "Hall", category = CostCategory.VENUE, estimatedMinor = 100, actualMinor = 0, dueDate = day))
        repo.addPayment(now().costs.single().id, 40, day)
        repo.saveTask(plan, Task(title = "Print cards", dueDate = day, done = true))
        repo.saveGift(plan, Gift(householdId = b, giver = "Nadia", what = "আংটি", amountMinor = 500, thanked = true))
        repo.saveGift(plan, Gift(giver = "Office", what = "Dinner set"))
        repo.createPlan(Plan(name = "Second", type = PlanType.OTHER, currency = "USD", createdAt = 9), listOf(EventFunction(name = "Main")), emptyList())
        val before = repo.getAll().map { it.plain() }
        val file = export()
        repo.deletePlan(plan)
        assertEquals(2, restore(file))
        assertEquals(before, repo.getAll().map { it.plain() })
        assertEquals("restoring twice does not double anything", 2, restore(file).let { repo.getAll().size })
    }

    @Test fun badBackupsChangeNothing() = runBlocking {
        add()
        val before = repo.getAll()
        val good = export()
        val manifest = "manifest.json" to """{"app":"guesttally","formatVersion":1}"""
        fun data(functions: String = """[{"id":1,"name":"W"}]""", rest: String = "") =
            "data.json" to """{"plans":[{"name":"P","type":"WEDDING","currency":"BDT","functions":$functions$rest}]}"""
        val guest = { people: Int, function: Int -> ""","households":[{"id":1,"name":"H","group":"FAMILY","side":"BOTH","adults":$people,"invitations":[{"functionId":$function,"adults":2,"children":0,"reply":"INVITED"}]}]""" }
        val cases = listOf(
            "random bytes" to Random(1).nextBytes(5000) to Reason.NOT_A_BACKUP,
            "empty file" to ByteArray(0) to Reason.NOT_A_BACKUP,
            "other zip" to zip("a.txt" to "hi") to Reason.NOT_A_BACKUP,
            "other app" to zip("manifest.json" to """{"app":"coverdate","formatVersion":1}""") to Reason.NOT_A_BACKUP,
            "newer version" to zip("manifest.json" to """{"app":"guesttally","formatVersion":3}""") to Reason.TOO_NEW,
            "no data" to zip(manifest) to Reason.DAMAGED,
            "broken json" to zip(manifest, "data.json" to "{\"plans\":[{") to Reason.DAMAGED,
            "no functions" to zip(manifest, data("[]")) to Reason.DAMAGED,
            "blank name" to zip(manifest, data("""[{"id":1,"name":" "}]""")) to Reason.DAMAGED,
            "bad date" to zip(manifest, data("""[{"id":1,"name":"W","date":"2027-02-31"}]""")) to Reason.DAMAGED,
            "bad time" to zip(manifest, data("""[{"id":1,"name":"W","startMinute":1440}]""")) to Reason.DAMAGED,
            "same id twice" to zip(manifest, data("""[{"id":1,"name":"W"},{"id":1,"name":"X"}]""")) to Reason.DAMAGED,
            "negative people" to zip(manifest, data(rest = guest(-1, 1))) to Reason.DAMAGED,
            "unknown function" to zip(manifest, data(rest = guest(2, 7))) to Reason.DAMAGED,
            "too many seated" to zip(manifest, data(rest = guest(2, 1) + ""","tables":[{"id":1,"functionId":1,"number":1,"seats":5}],"seatings":[{"tableId":1,"householdId":1,"people":3}]""")) to Reason.DAMAGED,
            "negative cost" to zip(manifest, data(rest = ""","costs":[{"name":"C","category":"FOOD","estimatedMinor":-1}]""")) to Reason.DAMAGED,
            "gift from nobody known" to zip(manifest, data(rest = ""","gifts":[{"householdId":4,"giver":"X"}]""")) to Reason.DAMAGED,
            "gift without a giver" to zip(manifest, data(rest = ""","gifts":[{"giver":" "}]""")) to Reason.DAMAGED,
            "too large" to zip(manifest, "data.json" to "x".repeat(200_000)) to Reason.TOO_LARGE,
        )
        val small = ZipBackupRepository(repo, maxBytes = 100_000)
        for ((case, reason) in cases) {
            val (name, bytes) = case
            val error = runCatching { small.restore { ByteArrayInputStream(bytes) } }.exceptionOrNull()
            assertTrue("$name gave $error", error is BackupException)
            assertEquals(name, reason, (error as BackupException).reason)
            assertEquals(name, before, repo.getAll())
        }
        // A file cut off anywhere, as by a failed copy, is either refused or restored in full. Never in part.
        val plain = before.map { it.plain() }
        for (size in good.indices step 7) {
            val error = runCatching { small.restore { ByteArrayInputStream(good.copyOf(size)) } }.exceptionOrNull()
            assertTrue("cut at $size gave $error", error == null || error is BackupException)
            assertEquals("cut at $size", plain, repo.getAll().map { it.plain() })
        }
    }

    /** The largest event promised in the requirements: 1,000 households at 10 functions. */
    @Test @Config(sdk = [36]) fun aThousandHouseholdsStayFast() = runBlocking {
        val functions = (1L..10).map { EventFunction(it, "F$it", position = it.toInt()) }
        val households = (1L..1000).map { id ->
            Household(id, "Family $id", Group.entries[(id % 5).toInt()], adults = 3, children = 1, invitations = functions.map { Invitation(it.id, 3, 1, Reply.entries[((id + it.id) % 4).toInt()], 3, 1) })
        }
        val tables = (1L..100).map { SeatingTable(it, 1, it.toInt(), 10) }
        repo.replaceAll(listOf(PlanDetails(Plan(name = "Big", type = PlanType.WEDDING, currency = "BDT"), functions, households, tables)))
        val id = repo.plans.first().single().id
        repo.get(id)
        lateinit var big: PlanDetails
        val read = measureTimeMillis { big = repo.get(id)!! }
        val filter = measureTimeMillis { assertEquals(112, GuestFilter("family 1", functionId = big.functions[0].id).apply(big.households).size) }
        val seats = measureTimeMillis { assertEquals(750, big.unseated(big.functions[0].id).size) }
        val change = measureTimeMillis { repo.setReply(big.households[0].id, big.functions[0].id, Reply.DECLINED) }
        var bytes = 0
        val file = measureTimeMillis { bytes = export().size }
        println("SCALE read=${read}ms filter=${filter}ms unseated=${seats}ms reply=${change}ms export=${file}ms size=${bytes / 1024}KB")
        assertTrue("read $read", read < 2000)
        assertTrue("reply $change", change < 200)
        assertEquals(1, restore(export()))
        assertEquals(1000, repo.getAll().single().households.size)
    }
}
