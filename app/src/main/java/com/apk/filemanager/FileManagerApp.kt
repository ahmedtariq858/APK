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

class AppContainer(app: Application) {
    val fileRepository = FileRepository()
    val mediaRepository = MediaRepository(app)
    val settingsRepository = SettingsRepository(app)
    val clipboard = FileClipboard()
}
