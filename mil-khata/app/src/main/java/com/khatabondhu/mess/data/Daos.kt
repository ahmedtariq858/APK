package com.khatabondhu.mess.data

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.Query
import androidx.room.Update
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

@Dao
interface MemberDao {
    @Query("SELECT * FROM members ORDER BY active DESC, name COLLATE NOCASE")
    fun observeAll(): Flow<List<Member>>
    @Query("SELECT * FROM members WHERE id = :id") fun observe(id: Long): Flow<Member?>
    @Query("SELECT * FROM members WHERE id = :id") suspend fun get(id: Long): Member?
    @Query("SELECT * FROM members") suspend fun all(): List<Member>
    @Insert suspend fun insert(m: Member): Long
    @Insert suspend fun insertAll(m: List<Member>)
    @Update suspend fun update(m: Member)
    @Delete suspend fun delete(m: Member)
    @Query("DELETE FROM members") suspend fun clear()
}

@Dao
interface MealDao {
    @Query("SELECT * FROM meals WHERE day BETWEEN :from AND :to")
    fun observeBetween(from: Long, to: Long): Flow<List<Meal>>
    @Query("SELECT * FROM meals WHERE day = :day") suspend fun forDay(day: Long): List<Meal>
    @Query("SELECT * FROM meals WHERE memberId = :memberId AND day = :day") suspend fun get(memberId: Long, day: Long): Meal?
    @Query("SELECT * FROM meals") suspend fun all(): List<Meal>
    @Upsert suspend fun upsert(m: Meal)
    @Insert suspend fun insertAll(m: List<Meal>)
    @Query("DELETE FROM meals WHERE memberId = :memberId AND day = :day") suspend fun delete(memberId: Long, day: Long)
    @Query("DELETE FROM meals") suspend fun clear()
}

@Dao
interface ExpenseDao {
    @Query("SELECT * FROM expenses WHERE date BETWEEN :from AND :to ORDER BY date DESC, id DESC")
    fun observeBetween(from: Long, to: Long): Flow<List<Expense>>
    @Query("SELECT * FROM expenses WHERE id = :id") suspend fun get(id: Long): Expense?
    @Query("SELECT * FROM expenses") suspend fun all(): List<Expense>
    @Insert suspend fun insert(e: Expense): Long
    @Insert suspend fun insertAll(e: List<Expense>)
    @Update suspend fun update(e: Expense)
    @Delete suspend fun delete(e: Expense)
    @Query("DELETE FROM expenses") suspend fun clear()
}

@Dao
interface DepositDao {
    @Query("SELECT * FROM deposits WHERE date BETWEEN :from AND :to ORDER BY date DESC, id DESC")
    fun observeBetween(from: Long, to: Long): Flow<List<Deposit>>
    @Query("SELECT * FROM deposits WHERE id = :id") suspend fun get(id: Long): Deposit?
    @Query("SELECT * FROM deposits") suspend fun all(): List<Deposit>
    @Insert suspend fun insert(d: Deposit): Long
    @Insert suspend fun insertAll(d: List<Deposit>)
    @Update suspend fun update(d: Deposit)
    @Delete suspend fun delete(d: Deposit)
    @Query("DELETE FROM deposits") suspend fun clear()
}
