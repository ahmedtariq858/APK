package com.guesttally.app

import android.database.sqlite.SQLiteFullException
import androidx.lifecycle.SavedStateHandle
import com.guesttally.app.domain.*
import com.guesttally.app.ui.HouseholdFormViewModel
import com.guesttally.app.ui.PlanViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** What happens when the phone is full, and when Android closes the app in the middle of typing. */
@RunWith(RobolectricTestRunner::class)
class FormTest {
    private val plan = PlanDetails(Plan(1, "P", PlanType.WEDDING, "BDT"), listOf(EventFunction(1, "Wedding")))

    private inner class Fake(val real: PlanRepository) : PlanRepository by real {
        var full = true
        var saves = 0
        override suspend fun get(planId: Long) = plan
        override val plans: Flow<List<Plan>> = flowOf(listOf(plan.plan))
        override suspend fun setTaskDone(taskId: Long, done: Boolean) = throw SQLiteFullException()
        override suspend fun saveHousehold(planId: Long, household: Household, invitedTo: Set<Long>): SavedHousehold {
            if (full) throw SQLiteFullException()
            saves++
            return SavedHousehold(1, false)
        }
    }

    private val app: GuestTallyApp = androidx.test.core.app.ApplicationProvider.getApplicationContext()
    private val fake = Fake(app.container.plans)

    @Before fun setUp() = Dispatchers.setMain(UnconfinedTestDispatcher())
    @After fun tearDown() = Dispatchers.resetMain()

    @Test fun nothingTypedIsLostWhenThePhoneIsFull() = runTest {
        val vm = HouseholdFormViewModel(1, 0, null, fake, SavedStateHandle())
        vm.edit { it?.copy(name = "Karim") }
        var left = 0
        vm.save(false) { left++ }
        assertTrue(vm.saveFailed)
        assertEquals("Karim", vm.draft?.name)
        assertEquals(0, left)
        fake.full = false
        vm.save(false) { left++ }
        assertEquals(1 to 1, left to fake.saves)
    }

    @Test fun typedTextSurvivesAndroidClosingTheApp() = runTest {
        val handle = SavedStateHandle()
        val vm = HouseholdFormViewModel(1, 0, null, fake, handle)
        assertFalse(vm.dirty)
        vm.edit { it?.copy(name = "Half typ") }
        val saved = handle.keys().associateWith { handle.get<Any?>(it) }
        val again = HouseholdFormViewModel(1, 0, null, fake, SavedStateHandle(saved))
        assertEquals("Half typ", again.draft?.name)
        assertTrue(again.dirty)
    }

    @Test fun aFailedTickSaysSo() = runTest {
        val settings = object : SettingsRepository {
            override val settings = MutableStateFlow(Settings())
            override suspend fun update(change: (Settings) -> Settings) { settings.value = change(settings.value) }
        }
        val vm = PlanViewModel(fake, settings, SavedStateHandle())
        vm.setTaskDone(1, true)
        assertEquals(Unit, vm.failed.first())
    }
}
