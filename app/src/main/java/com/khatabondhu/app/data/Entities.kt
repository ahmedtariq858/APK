package com.khatabondhu.app.data

import androidx.room.Embedded
import androidx.room.Entity
import androidx.room.ForeignKey
import androidx.room.Index
import androidx.room.PrimaryKey

object PartyType {
    const val CUSTOMER = 0
    const val SUPPLIER = 1
}

/** Ledger entry kind. DUE increases what the party owes / what we owe them; PAYMENT reduces it. */
object EntryKind {
    /** Customer: বাকি দিলাম · Supplier: বাকিতে কিনলাম */
    const val DUE = 0
    /** Customer: জমা পেলাম · Supplier: টাকা দিলাম */
    const val PAYMENT = 1
}

object CashKind {
    const val SALE = 0
    const val EXPENSE = 1
}

@Entity(tableName = "parties", indices = [Index("type")])
data class Party(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val phone: String = "",
    val address: String = "",
    val type: Int = PartyType.CUSTOMER,
    val createdAt: Long = System.currentTimeMillis(),
)

@Entity(
    tableName = "ledger_entries",
    foreignKeys = [ForeignKey(
        entity = Party::class,
        parentColumns = ["id"],
        childColumns = ["partyId"],
        onDelete = ForeignKey.CASCADE,
    )],
    indices = [Index("partyId"), Index("date")],
)
data class LedgerEntry(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val partyId: Long,
    val kind: Int,
    /** poisha */
    val amount: Long,
    val note: String = "",
    val date: Long,
    val createdAt: Long = System.currentTimeMillis(),
)

@Entity(tableName = "cash_entries", indices = [Index("date")])
data class CashEntry(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val kind: Int,
    /** poisha */
    val amount: Long,
    val category: String = "",
    val note: String = "",
    val date: Long,
    val createdAt: Long = System.currentTimeMillis(),
)

data class PartyWithBalance(
    @Embedded val party: Party,
    /** positive = customer owes us / we owe supplier */
    val balance: Long,
    val lastDate: Long?,
    val entryCount: Int,
)

data class LedgerEntryWithParty(
    @Embedded val entry: LedgerEntry,
    val partyName: String,
    val partyType: Int,
)

data class KindTotal(val partyType: Int, val kind: Int, val total: Long)
