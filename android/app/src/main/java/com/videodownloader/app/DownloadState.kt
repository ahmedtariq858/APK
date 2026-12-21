package com.videodownloader.app

import androidx.lifecycle.LiveData
import androidx.lifecycle.MutableLiveData

/** What the screen shows. Written by DownloadService, read by MainActivity. */
object DownloadState {
    data class Status(
        val running: Boolean = false,
        val title: String = "",
        /** 0..100, or -1 when unknown. */
        val progress: Float = -1f,
        val etaSeconds: Long = -1,
        val message: String = "",
        val queued: Int = 0,
    )

    private var current = Status()
    private val _status = MutableLiveData(current)
    val status: LiveData<Status> = _status

    private val logText = StringBuilder()
    private val _log = MutableLiveData("")
    val log: LiveData<String> = _log

    @Synchronized
    fun update(change: (Status) -> Status): Status {
        current = change(current)
        _status.postValue(current)
        return current
    }

    fun get(): Status = synchronized(this) { current }

    fun log(line: String) {
        synchronized(logText) {
            logText.append(line.trimEnd()).append('\n')
            if (logText.length > 20_000) logText.delete(0, logText.length - 15_000)
            _log.postValue(logText.toString())
        }
    }
}
