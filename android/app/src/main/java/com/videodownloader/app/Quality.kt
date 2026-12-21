package com.videodownloader.app

import com.yausername.youtubedl_android.YoutubeDLRequest

/** Choices in the Quality list. Video is merged to MP4, preferring H.264/AAC so every phone can play it. */
enum class Quality(val labelRes: Int, private val maxHeight: Int?, val audioOnly: Boolean = false) {
    BEST(R.string.q_best, null),
    P1080(R.string.q_1080, 1080),
    P720(R.string.q_720, 720),
    P480(R.string.q_480, 480),
    P360(R.string.q_360, 360),
    MP3(R.string.q_mp3, null, audioOnly = true);

    fun apply(req: YoutubeDLRequest) {
        if (audioOnly) {
            req.addOption("-f", "ba/b")
            req.addOption("-x")
            req.addOption("--audio-format", "mp3")
            req.addOption("--audio-quality", "192K")
            return
        }
        val h = maxHeight
        req.addOption(
            "-f",
            if (h == null) "bv*+ba/b" else "bv*[height<=$h]+ba/b[height<=$h]/b",
        )
        req.addOption("-S", "res,vcodec:h264,acodec:aac")
        req.addOption("--merge-output-format", "mp4")
    }
}
