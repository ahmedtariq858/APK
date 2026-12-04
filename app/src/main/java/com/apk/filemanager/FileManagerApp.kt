package com.apk.filemanager

import android.app.Application
import coil.ImageLoader
import coil.ImageLoaderFactory
import coil.decode.VideoFrameDecoder
import coil.disk.DiskCache
import coil.memory.MemoryCache
import com.apk.filemanager.data.FileClipboard
import com.apk.filemanager.data.FileRepository
import com.apk.filemanager.data.MediaRepository
import com.apk.filemanager.data.SettingsRepository
import com.apk.filemanager.data.StorageVolumeInfo
import com.apk.filemanager.data.StorageVolumes

class FileManagerApp : Application(), ImageLoaderFactory {

    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }

    override fun newImageLoader(): ImageLoader = ImageLoader.Builder(this)
        .components { add(VideoFrameDecoder.Factory()) }
        .memoryCache { MemoryCache.Builder(this).maxSizePercent(0.25).build() }
        .diskCache {
            DiskCache.Builder()
                .directory(cacheDir.resolve("thumbnails"))
                .maxSizeBytes(128L * 1024 * 1024)
                .build()
        }
        .crossfade(150)
        .respectCacheHeaders(false)
        .build()
}

class AppContainer(private val app: Application) {
    val fileRepository = FileRepository()
    val mediaRepository = MediaRepository(app)
    val settingsRepository = SettingsRepository(app)
    val clipboard = FileClipboard()

    /** Mounted volumes, re-read each call so inserted or removed cards show up. */
    fun volumes(): List<StorageVolumeInfo> = StorageVolumes.list(app)
}
