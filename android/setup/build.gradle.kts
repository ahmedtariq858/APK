import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// "TV Setup": a phone app that sets up hotel / showroom TVs over Wi-Fi ADB (the laptop
// scripts in tools/tv-setup, without a laptop). Signed with the Atithi key when it is there.
val signing = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
    System.getenv("HOTEL_STORE_FILE")?.let { setProperty("storeFile", it) }
    System.getenv("HOTEL_STORE_PASSWORD")?.let { setProperty("storePassword", it) }
    System.getenv("HOTEL_KEY_ALIAS")?.let { setProperty("keyAlias", it) }
    System.getenv("HOTEL_KEY_PASSWORD")?.let { setProperty("keyPassword", it) }
}
val hasKey = signing.getProperty("storeFile")?.let { file(it).exists() } == true

android {
    namespace = "com.atithitv.setup"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.atithitv.setup"
        minSdk = 24
        targetSdk = 34
        versionCode = (project.findProperty("setupVersionCode") as String?)?.toInt() ?: 1
        versionName = (project.findProperty("setupVersionName") as String?) ?: "0.1.0"
        buildConfigField("String", "DEFAULT_SERVER", "\"${project.findProperty("defaultServer") ?: "https://app.atithitv.com"}\"")
    }

    signingConfigs {
        if (hasKey) create("release") {
            storeFile = file(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            // BouncyCastle and Conscrypt are used through reflection-heavy APIs: no shrinking.
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    buildFeatures { buildConfig = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    packaging {
        resources {
            excludes += setOf("META-INF/versions/9/OSGI-INF/MANIFEST.MF", "META-INF/*.SF", "META-INF/*.DSA", "META-INF/*.RSA")
        }
    }

    testOptions { unitTests.all { it.systemProperty("spakeRef", System.getProperty("spakeRef") ?: ""); it.systemProperty("realAdb", System.getProperty("realAdb") ?: "") } }

    applicationVariants.all {
        val variant = this
        outputs.all {
            (this as com.android.build.gradle.internal.api.BaseVariantOutputImpl).outputFileName =
                "tv-setup-${variant.versionName}-${variant.buildType.name}.apk"
        }
    }
}

dependencies {
    implementation("org.bouncycastle:bcprov-jdk18on:1.77")
    implementation("org.bouncycastle:bcpkix-jdk18on:1.77")
    // TLS 1.3 with exported keying material (ADB pairing) on every Android version
    implementation("org.conscrypt:conscrypt-android:2.5.2")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.conscrypt:conscrypt-openjdk-uber:2.5.2")
}
