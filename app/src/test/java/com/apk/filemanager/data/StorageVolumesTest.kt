package com.apk.filemanager.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class StorageVolumesTest {
    private val internal = StorageVolumeInfo("/storage/emulated/0", "Internal storage", VolumeKind.INTERNAL, 100, 50, false)
    private val sd = StorageVolumeInfo("/storage/1A2B-3C4D", "SD card", VolumeKind.SD_CARD, 100, 80, false)
    private val vols = listOf(internal, sd)

    @Test
    fun picksVolumeContainingPath() {
        assertEquals(sd, StorageVolumes.volumeFor("/storage/1A2B-3C4D", vols))
        assertEquals(sd, StorageVolumes.volumeFor("/storage/1A2B-3C4D/DCIM/Camera", vols))
        assertEquals(internal, StorageVolumes.volumeFor("/storage/emulated/0/Download", vols))
    }

    @Test
    fun doesNotMatchSiblingWithSamePrefix() {
        assertNull(StorageVolumes.volumeFor("/storage/1A2B-3C4DX/file", vols))
        assertNull(StorageVolumes.volumeFor("/data/local", vols))
    }
}
