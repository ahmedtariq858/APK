package com.khatabondhu.app.data

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface PartyDao {
    @Query(
        """
        SELECT p.*,
               COALESCE(SUM(CASE WHEN e.kind = 0 THEN e.amount ELSE -e.amount END), 0) AS balance,
               MAX(e.date) AS lastDate,
               COUNT(e.id) AS entryCount
        FROM parties p LEFT JOIN ledger_entries e ON e.partyId = p.id
        GROUP BY p.id
        """
    )
    fun observeAllWithBalance(): Flow<List<PartyWithBalance>>

    @Query(
        """
        SELECT p.*,
               COALESCE(SUM(CASE WHEN e.kind = 0 THEN e.amount ELSE -e.amount END), 0) AS balance,
               MAX(e.date) AS lastDate,
               COUNT(e.id) AS entryCount
        FROM parties p LEFT JOIN ledger_entries e ON e.partyId = p.id
        WHERE p.id = :id
        GROUP BY p.id
        """
    )
    fun observeWithBalance(id: Long): Flow<PartyWithBalance?>

    @Query("SELECT * FROM parties WHERE id = :id")
    suspend fun get(id: Long): Party?

    @Query("SELECT * FROM parties")
    suspend fun all(): List<Party>

    @Insert suspend fun insert(p: Party): Long
    @Insert suspend fun insertAll(p: List<Party>)
    @Update suspend fun update(p: Party)
    @Delete suspend fun delete(p: Party)
    @Query("DELETE FROM parties") suspend fun clear()
}

@Dao
interface LedgerDao {
    @Query("SELECT * FROM ledger_entries WHERE partyId = :partyId ORDER BY date ASC, id ASC")
    fun observeForParty(partyId: Long): Flow<List<LedgerEntry>>

    @Query(
        """
        SELECT e.*, p.name AS partyName, p.type AS partyType
        FROM ledger_entries e JOIN parties p ON p.id = e.partyId
        ORDER BY e.date DESC, e.id DESC LIMIT :limit
        """
    )
    fun observeRecent(limit: Int): Flow<List<LedgerEntryWithParty>>

    @Query(
        """
        SELECT e.*, p.name AS partyName, p.type AS partyType
        FROM ledger_entries e JOIN parties p ON p.id = e.partyId
        WHERE e.date BETWEEN :from AND :to
        ORDER BY e.date DESC, e.id DESC
        """
    )
    fun observeBetween(from: Long, to: Long): Flow<List<LedgerEntryWithParty>>

    @Query(
        """
        SELECT p.type AS partyType, e.kind AS kind, COALESCE(SUM(e.amount), 0) AS total
        FROM ledger_entries e JOIN parties p ON p.id = e.partyId
        WHERE e.date BETWEEN :from AND :to
        GROUP BY p.type, e.kind
        """
    )
    fun observeTotals(from: Long, to: Long): Flow<List<KindTotal>>

    @Query("SELECT * FROM ledger_entries WHERE id = :id")
    suspend fun get(id: Long): LedgerEntry?

    @Query("SELECT * FROM ledger_entries")
    suspend fun all(): List<LedgerEntry>

    @Insert suspend fun insert(e: LedgerEntry): Long
    @Insert suspend fun insertAll(e: List<LedgerEntry>)
    @Update suspend fun update(e: LedgerEntry)
    @Delete suspend fun delete(e: LedgerEntry)
    @Query("DELETE FROM ledger_entries") suspend fun clear()
}

@Dao
interface CashDao {
    @Query("SELECT * FROM cash_entries WHERE date BETWEEN :from AND :to ORDER BY date DESC, id DESC")
    fun observeBetween(from: Long, to: Long): Flow<List<CashEntry>>

    @Query("SELECT * FROM cash_entries ORDER BY date DESC, id DESC LIMIT :limit")
    fun observeRecent(limit: Int): Flow<List<CashEntry>>

    @Query("SELECT * FROM cash_entries WHERE id = :id")
    suspend fun get(id: Long): CashEntry?

    @Query("SELECT * FROM cash_entries")
    suspend fun all(): List<CashEntry>

    @Insert suspend fun insert(e: CashEntry): Long
    @Insert suspend fun insertAll(e: List<CashEntry>)
    @Update suspend fun update(e: CashEntry)
    @Delete suspend fun delete(e: CashEntry)
    @Query("DELETE FROM cash_entries") suspend fun clear()
}
