package com.apk.filemanager.data

import kotlinx.coroutines.flow.last
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.io.FileOutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class FileRepositoryTest {

    @get:Rule
    val tmp = TemporaryFolder()

    private val repo = FileRepository()
    private lateinit var root: File

    @Before
    fun setUp() {
        root = tmp.root
        File(root, "docs").mkdirs()
        File(root, "docs/a.txt").writeText("hello")
        File(root, "docs/sub").mkdirs()
        File(root, "docs/sub/b.txt").writeText("world!")
        File(root, ".hidden").writeText("x")
        File(root, "dest").mkdirs()
    }

    @Test
    fun listFiles_respectsHiddenFlag() = runBlocking {
        val visible = repo.listFiles(root.path, showHidden = false).map { it.name }.toSet()
        assertEquals(setOf("docs", "dest"), visible)
        val all = repo.listFiles(root.path, showHidden = true).map { it.name }.toSet()
        assertTrue(".hidden" in all)
    }

    @Test
    fun copy_copiesRecursivelyAndReportsProgress() = runBlocking {
        val events = repo.transfer(listOf(File(root, "docs").path), File(root, "dest").path, move = false).toList()
        assertTrue(events.last().done)
        assertEquals(11L, events.last().totalBytes)
        assertEquals("world!", File(root, "dest/docs/sub/b.txt").readText())
        assertTrue(File(root, "docs/a.txt").exists())
    }

    @Test
    fun copy_twiceCreatesUniqueName() = runBlocking {
        val src = File(root, "docs/a.txt").path
        repo.transfer(listOf(src), File(root, "dest").path, move = false).last()
        repo.transfer(listOf(src), File(root, "dest").path, move = false).last()
        assertTrue(File(root, "dest/a.txt").exists())
        assertTrue(File(root, "dest/a (1).txt").exists())
    }

    @Test
    fun move_removesSource() = runBlocking {
        repo.transfer(listOf(File(root, "docs").path), File(root, "dest").path, move = true).last()
        assertFalse(File(root, "docs").exists())
        assertEquals("hello", File(root, "dest/docs/a.txt").readText())
    }

    @Test
    fun copy_intoItselfIsRejected() = runBlocking {
        try {
            repo.transfer(listOf(File(root, "docs").path), File(root, "docs/sub").path, move = false).last()
            fail("expected failure")
        } catch (e: java.io.IOException) {
            assertTrue(e.message!!.contains("into itself"))
        }
    }

    @Test
    fun compressAndExtract_roundTrip() = runBlocking {
        val zip = File(root, "out.zip")
        repo.compress(listOf(File(root, "docs").path), zip.path).last()
        assertTrue(zip.length() > 0)
        repo.extract(zip.path, File(root, "dest").path).last()
        assertEquals("hello", File(root, "dest/out/docs/a.txt").readText())
        assertEquals("world!", File(root, "dest/out/docs/sub/b.txt").readText())
    }

    @Test
    fun extract_blocksZipSlip() = runBlocking {
        val zip = File(root, "evil.zip")
        ZipOutputStream(FileOutputStream(zip)).use {
            it.putNextEntry(ZipEntry("../../escaped.txt"))
            it.write("bad".toByteArray())
            it.closeEntry()
        }
        try {
            repo.extract(zip.path, File(root, "dest").path).last()
            fail("expected failure")
        } catch (e: java.io.IOException) {
            assertTrue(e.message!!.contains("Unsafe"))
        }
        assertFalse(File(root.parentFile, "escaped.txt").exists())
    }

    @Test
    fun renameCreateDelete() = runBlocking {
        repo.createFolder(root.path, "new")
        repo.createFile(File(root, "new").path, "f.txt")
        repo.rename(File(root, "new/f.txt").path, "g.txt")
        assertTrue(File(root, "new/g.txt").exists())
        try {
            repo.createFolder(root.path, "new"); fail("duplicate allowed")
        } catch (_: java.io.IOException) {
        }
        assertEquals(1, repo.delete(listOf(File(root, "new").path)))
        assertFalse(File(root, "new").exists())
    }

    @Test
    fun search_findsNestedMatches() = runBlocking {
        val names = repo.search(root.path, "B.TX", showHidden = false).toList().map { it.name }
        assertEquals(listOf("b.txt"), names)
    }

    @Test
    fun folderStats_countsEverything() = runBlocking {
        val (size, files, folders) = repo.folderStats(File(root, "docs").path)
        assertEquals(11L, size)
        assertEquals(2, files)
        assertEquals(1, folders)
    }

    @Test
    fun sorting_foldersFirstThenBySize() {
        val items = listOf(
            item("z.bin", 10), item("a.bin", 300), item("folder", 0, dir = true), item("m.bin", 50),
        )
        assertEquals(listOf("folder", "z.bin", "m.bin", "a.bin"), items.sortedWith(SortBy.SIZE, true).map { it.name })
        assertEquals(listOf("folder", "a.bin", "m.bin", "z.bin"), items.sortedWith(SortBy.SIZE, false).map { it.name })
        assertEquals(listOf("a.bin", "folder", "m.bin", "z.bin"), items.sortedWith(SortBy.NAME, true, foldersFirst = false).map { it.name })
    }

    private fun item(name: String, size: Long, dir: Boolean = false) = FileItem(
        path = "/x/$name", name = name, isDirectory = dir, size = size, lastModified = 0, isHidden = false,
        childCount = 0, extension = name.substringAfterLast('.', ""),
        type = if (dir) FileType.FOLDER else FileType.OTHER,
    )
}
