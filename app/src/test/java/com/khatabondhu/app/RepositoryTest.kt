package com.khatabondhu.app

import androidx.test.core.app.ApplicationProvider
import com.khatabondhu.app.data.AppDatabase
import com.khatabondhu.app.data.AppSettings
import com.khatabondhu.app.data.EntryKind
import com.khatabondhu.app.data.LedgerEntry
import com.khatabondhu.app.data.Party
import com.khatabondhu.app.data.PartyType
import com.khatabondhu.app.data.Repository
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class RepositoryTest {
    private val ctx = ApplicationProvider.getApplicationContext<KhataApp>()

    @Test fun balanceIsDueMinusPayments() = runBlocking {
        val repo = Repository(AppDatabase.inMemory(ctx))
        val id = repo.saveParty(Party(name = "করিম", type = PartyType.CUSTOMER))
        repo.saveEntry(LedgerEntry(partyId = id, kind = EntryKind.DUE, amount = 100_00, date = 1))
        repo.saveEntry(LedgerEntry(partyId = id, kind = EntryKind.DUE, amount = 50_50, date = 2))
        repo.saveEntry(LedgerEntry(partyId = id, kind = EntryKind.PAYMENT, amount = 30_00, date = 3))
        val p = repo.party(id).first()!!
        assertEquals(120_50L, p.balance)
        assertEquals(3, p.entryCount)
    }

    @Test fun deletingPartyDeletesItsEntries() = runBlocking {
        val repo = Repository(AppDatabase.inMemory(ctx))
        val id = repo.saveParty(Party(name = "সালমা"))
        repo.saveEntry(LedgerEntry(partyId = id, kind = EntryKind.DUE, amount = 10_00, date = 1))
        repo.deleteParty(repo.getParty(id)!!)
        assertTrue(repo.ledgerFor(id).first().isEmpty())
    }

    @Test fun backupRoundTripRestoresEverything() = runBlocking {
        val a = Repository(AppDatabase.inMemory(ctx))
        DemoData.seed(a)
        val json = a.exportJson(AppSettings(shopName = "মায়ের দোয়া স্টোর"))
        val before = a.partiesWithBalance.first().associate { it.party.name to it.balance }

        val b = Repository(AppDatabase.inMemory(ctx))
        val r = b.importJson(json)
        assertEquals("মায়ের দোয়া স্টোর", r.shop?.first)
        val after = b.partiesWithBalance.first().associate { it.party.name to it.balance }
        assertEquals(before, after)
        assertEquals(9, r.parties)
    }

    @Test(expected = IllegalArgumentException::class)
    fun importRejectsForeignFile() { runBlocking { Repository(AppDatabase.inMemory(ctx)).importJson("""{"app":"other"}""") } }
}
