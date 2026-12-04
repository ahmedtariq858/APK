# File Manager (Kotlin + Jetpack Compose)

A complete, fast file manager for Android built with Kotlin, Jetpack Compose and Material 3.

## Features

- **Home**: storage usage card with an animated per-category breakdown, category shortcuts, bookmarks and recent files.
- **Browser**: list or grid view, breadcrumb path bar, sort by name, date, size or type, folders-first option, hidden files toggle, pull to refresh, and smooth slide transitions between folders that keep each folder's scroll position.
- **File operations**: multi-select (long press), copy, move, paste, rename, delete (with confirmation), new folder or file, compress to ZIP and extract ZIP. Copy, move, compress and extract show a cancellable progress dialog.
- **Categories**: Images, Videos, Audio, Documents, Downloads, Apps (APK), Archives and Recent, read from the MediaStore index so they load instantly. Each has sort, filter and grid/list views.
- **Search**: recursive name search that streams results as it finds them, either across the whole device or inside the current folder.
- **Open, share and properties**: opens files in other apps through `FileProvider`, including "Open with" and installing APKs. Shares one or many files. The properties view shows size, folder contents, modified date and access rights.
- **Thumbnails**: image and video thumbnails through Coil, with memory and disk caching.
- **Settings**: system, light or dark theme, Material You dynamic colour (Android 12+), and the file options above. Settings are saved with DataStore.
- **Polish**: splash screen, edge-to-edge layout, and animated list items, selection, toolbars and progress.

## Tech stack

Kotlin 2.0 · Jetpack Compose (BOM 2024.12) · Material 3 · Navigation Compose · ViewModel + StateFlow · Coroutines/Flow · DataStore · Coil · AGP 8.7 · minSdk 26, targetSdk 35

## Project structure

```
app/src/main/java/com/apk/filemanager/
├── FileManagerApp.kt          # Application, DI container, Coil image loader
├── MainActivity.kt            # Splash, theme, permission gate
├── data/                      # FileRepository (I/O ops), MediaRepository, SettingsRepository, models
├── util/                      # Formatting, open/share intents, storage permission helpers
└── ui/
    ├── home/  browser/  category/  search/  settings/  permission/
    ├── components/            # File rows/grid cells, icons, dialogs, bottom sheet
    ├── navigation/            # NavHost with animated transitions
    └── theme/
```

## Build

Requires JDK 17+ and the Android SDK (platform 35).

```bash
./gradlew assembleDebug      # app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease    # minified, signed with the debug key (replace before publishing)
./gradlew testDebugUnitTest  # unit tests for copy/move/zip/extract/search/sort
```

Or open the folder in Android Studio and press Run.

## Permissions

On Android 11 and later the app asks for **All files access** (`MANAGE_EXTERNAL_STORAGE`), which a full file manager needs. On Android 8–10 it uses the classic read/write storage permissions. Google Play only allows `MANAGE_EXTERNAL_STORAGE` for apps whose core purpose needs it, and file managers qualify.
