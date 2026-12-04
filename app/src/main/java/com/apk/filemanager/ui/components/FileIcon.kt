package com.apk.filemanager.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.InsertDriveFile
import androidx.compose.material.icons.automirrored.filled.TextSnippet
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.AudioFile
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.FolderZip
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.PlayCircle
import androidx.compose.material.icons.filled.Slideshow
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material.icons.filled.VideoFile
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.compose.SubcomposeAsyncImage
import coil.request.ImageRequest
import coil.request.videoFrameMillis
import com.apk.filemanager.data.FileItem
import com.apk.filemanager.data.FileType
import com.apk.filemanager.ui.theme.FileColors
import java.io.File

fun FileType.icon(): ImageVector = when (this) {
    FileType.FOLDER -> Icons.Filled.Folder
    FileType.IMAGE -> Icons.Filled.Image
    FileType.VIDEO -> Icons.Filled.VideoFile
    FileType.AUDIO -> Icons.Filled.AudioFile
    FileType.DOCUMENT -> Icons.Filled.Description
    FileType.PDF -> Icons.Filled.PictureAsPdf
    FileType.SPREADSHEET -> Icons.Filled.TableChart
    FileType.PRESENTATION -> Icons.Filled.Slideshow
    FileType.ARCHIVE -> Icons.Filled.FolderZip
    FileType.APK -> Icons.Filled.Android
    FileType.CODE -> Icons.Filled.Code
    FileType.TEXT -> Icons.AutoMirrored.Filled.TextSnippet
    FileType.OTHER -> Icons.AutoMirrored.Filled.InsertDriveFile
}

fun FileType.color(): Color = when (this) {
    FileType.FOLDER -> FileColors.Folder
    FileType.IMAGE -> FileColors.Image
    FileType.VIDEO -> FileColors.Video
    FileType.AUDIO -> FileColors.Audio
    FileType.DOCUMENT -> FileColors.Document
    FileType.PDF -> FileColors.Pdf
    FileType.SPREADSHEET -> FileColors.Sheet
    FileType.PRESENTATION -> FileColors.Slides
    FileType.ARCHIVE -> FileColors.Archive
    FileType.APK -> FileColors.Apk
    FileType.CODE -> FileColors.Code
    FileType.TEXT -> FileColors.Text
    FileType.OTHER -> FileColors.Other
}

@Composable
fun TypeBadge(type: FileType, size: Dp, modifier: Modifier = Modifier) {
    val color = type.color()
    Box(
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(size / 4))
            .background(color.copy(alpha = 0.16f)),
        contentAlignment = Alignment.Center,
    ) {
        Icon(type.icon(), contentDescription = null, tint = color, modifier = Modifier.size(size * 0.56f))
    }
}

/** Thumbnail for images and videos, otherwise a coloured type badge. */
@Composable
fun FileIcon(item: FileItem, size: Dp, modifier: Modifier = Modifier) {
    if (!item.type.hasThumbnail) {
        TypeBadge(item.type, size, modifier)
        return
    }
    val context = LocalContext.current
    val request = remember(item.path, item.lastModified) {
        ImageRequest.Builder(context)
            .data(File(item.path))
            .memoryCacheKey("${item.path}:${item.lastModified}")
            .diskCacheKey("${item.path}:${item.lastModified}")
            .size(256)
            .videoFrameMillis(1000)
            .build()
    }
    Box(modifier = modifier.size(size).clip(RoundedCornerShape(size / 4))) {
        SubcomposeAsyncImage(
            model = request,
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize(),
            loading = { TypeBadge(item.type, size) },
            error = { TypeBadge(item.type, size) },
        )
        if (item.type == FileType.VIDEO) {
            Icon(
                Icons.Filled.PlayCircle,
                contentDescription = null,
                tint = Color.White.copy(alpha = 0.9f),
                modifier = Modifier.align(Alignment.Center).size(size * 0.4f),
            )
        }
    }
}
