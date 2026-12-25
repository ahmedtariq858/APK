import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Two brands from one code base (product flavors):
//   atithi → com.atithitv.launcher  "Atithi TV"       (gradle property defaultServer)
//   rangs  → com.rangs.hotelmode    "Rangs Hotel TV"  (gradle property rangsServer; empty = typed in the TV-admin menu)
//   signage → com.atithitv.signage  "Atithi Signage"  (gradle property signageServer; own version numbers
//             signageVersionCode / signageVersionName; signed with the Atithi key)
// Each brand has its own signing key. Optional release signing: android/keystore.properties with
//   storeFile=…  storePassword=…  keyAlias=…  keyPassword=…                       (Atithi)
//   rangs.storeFile=…  rangs.storePassword=…  rangs.keyAlias=…  rangs.keyPassword=…  (Rangs)
// (or the same names as HOTEL_* / RANGS_* environment variables in CI).
val signing = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
    System.getenv("HOTEL_STORE_FILE")?.let { setProperty("storeFile", it) }
    System.getenv("HOTEL_STORE_PASSWORD")?.let { setProperty("storePassword", it) }
    System.getenv("HOTEL_KEY_ALIAS")?.let { setProperty("keyAlias", it) }
    System.getenv("HOTEL_KEY_PASSWORD")?.let { setProperty("keyPassword", it) }
    System.getenv("RANGS_STORE_FILE")?.let { setProperty("rangs.storeFile", it) }
    System.getenv("RANGS_STORE_PASSWORD")?.let { setProperty("rangs.storePassword", it) }
    System.getenv("RANGS_KEY_ALIAS")?.let { setProperty("rangs.keyAlias", it) }
    System.getenv("RANGS_KEY_PASSWORD")?.let { setProperty("rangs.keyPassword", it) }
}
fun hasKey(prefix: String) = signing.getProperty("${prefix}storeFile")?.let { file(it).exists() } == true

// White-label signage app for a client: the signage app under the client's own name, icon, package and server.
// Only exists when -PwlAppId=… is given (see docs/white-label.md and tools/white-label/make-res.py):
//   -PwlAppId=com.client.signage -PwlServer=https://signage.client.com -PwlRes=/path/to/res -PwlFile=client-signage
//   optional -PwlVersionCode / -PwlVersionName; signing with wl.storeFile… in keystore.properties (the client's own key).
val wlId = (project.findProperty("wlAppId") as String?)?.takeIf { it.isNotBlank() }
val wlRes = project.findProperty("wlRes") as String?

android {
    namespace = "com.atithitv.launcher"
    compileSdk = 34

    defaultConfig {
        minSdk = 24
        targetSdk = 34
        versionCode = (project.findProperty("versionCode") as String?)?.toInt() ?: 29
        versionName = (project.findProperty("versionName") as String?) ?: "2.5.9"
    }

    signingConfigs {
        for ((name, prefix) in listOf("atithi" to "", "rangs" to "rangs.", "wl" to "wl.")) {
            if (hasKey(prefix)) create(name) {
                storeFile = file(signing.getProperty("${prefix}storeFile"))
                storePassword = signing.getProperty("${prefix}storePassword")
                keyAlias = signing.getProperty("${prefix}keyAlias")
                keyPassword = signing.getProperty("${prefix}keyPassword")
            }
        }
    }

    flavorDimensions += "brand"
    productFlavors {
        create("atithi") {
            dimension = "brand"
            applicationId = "com.atithitv.launcher"
            // Server the TV talks to before anyone sets it in the TV-admin menu.
            buildConfigField("String", "DEFAULT_SERVER", "\"${project.findProperty("defaultServer") ?: ""}\"")
            buildConfigField("String", "BRAND", "\"atithi\"")
            signingConfig = signingConfigs.findByName("atithi") ?: signingConfigs.getByName("debug")
        }
        create("rangs") {
            dimension = "brand"
            applicationId = "com.rangs.hotelmode"
            buildConfigField("String", "DEFAULT_SERVER", "\"${project.findProperty("rangsServer") ?: ""}\"")
            buildConfigField("String", "BRAND", "\"rangs\"")
            signingConfig = signingConfigs.findByName("rangs") ?: signingConfigs.getByName("debug")
        }
        create("signage") {
            dimension = "brand"
            applicationId = "com.atithitv.signage"
            versionCode = (project.findProperty("signageVersionCode") as String?)?.toInt() ?: 16
            versionName = (project.findProperty("signageVersionName") as String?) ?: "1.4.0"
            buildConfigField("String", "DEFAULT_SERVER", "\"${project.findProperty("signageServer") ?: ""}\"")
            buildConfigField("String", "BRAND", "\"signage\"")
            signingConfig = signingConfigs.findByName("atithi") ?: signingConfigs.getByName("debug")
        }
        if (wlId != null) create("wl") {
            dimension = "brand"
            applicationId = wlId
            versionCode = (project.findProperty("wlVersionCode") as String?)?.toInt() ?: 1
            versionName = (project.findProperty("wlVersionName") as String?) ?: "1.0.0"
            buildConfigField("String", "DEFAULT_SERVER", "\"${project.findProperty("wlServer") ?: ""}\"")
            buildConfigField("String", "BRAND", "\"signage\"") // behaves as the signage app
            signingConfig = signingConfigs.findByName("wl") ?: signingConfigs.getByName("debug")
        }
    }
    // Atithi Signage shares the Atithi-only code (HDMI player) — it has nothing of its own there.
    sourceSets.getByName("signage").java.srcDir("src/atithi/java")
    if (wlId != null) sourceSets.getByName("wl").apply {
        java.srcDir("src/atithi/java")
        manifest.srcFile("src/signage/AndroidManifest.xml") // pendrive permissions, as the signage app
        res.srcDir(requireNotNull(wlRes) { "-PwlRes=<folder made by tools/white-label/make-res.py> is needed" })
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    buildFeatures { buildConfig = true }
    // JVM tests (MediaCache): Android framework calls such as Log return defaults instead of throwing.
    testOptions { unitTests.isReturnDefaultValues = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    applicationVariants.all {
        val variant = this
        outputs.all {
            (this as com.android.build.gradle.internal.api.BaseVariantOutputImpl).outputFileName =
                "${when (variant.flavorName) { "rangs" -> "rangs-hotel-tv"; "signage" -> "atithi-signage"; "wl" -> (project.findProperty("wlFile") as String? ?: "signage"); else -> "atithi-tv" }}-${variant.versionName}-${variant.buildType.name}.apk"
        }
    }
}

dependencies {
    // Android's own video player for signage videos (NativeVideo): far lighter than the WebView's on TV boxes
    implementation("androidx.media3:media3-exoplayer:1.4.1")
    testImplementation("junit:junit:4.13.2")
}

// The guest screen lives in ../server/public/tv. Bundle a copy into the APK so the
// TV can show the welcome screen even when the server is unreachable at boot.
// The admin panel is bundled too, for standalone mode (the TV runs the server itself).
val copyGuestScreen by tasks.registering(Copy::class) {
    from(rootProject.file("../server/public")) { include("tv/**", "admin/**") }
    into(layout.projectDirectory.dir("src/main/assets"))
}
tasks.named("preBuild") { dependsOn(copyGuestScreen) }
