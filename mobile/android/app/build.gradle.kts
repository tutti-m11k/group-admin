import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
    id("com.google.gms.google-services")
}

// Wczytywane z android/group-admin-key.properties (plik NIE jest w repo — patrz
// android/group-admin-key.properties.example). Bez niego release zbuduje się kluczem
// debug. Publikacja wymaga osobnego keystore'a projektu Group Admin.
val keystorePropertiesFile = rootProject.file("group-admin-key.properties")
val keystoreProperties = Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(FileInputStream(keystorePropertiesFile))
}

android {
    namespace = "com.FullStag.GroupAdmin"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        applicationId = "com.FullStag.GroupAdmin"
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName

        // App Links zaproszeń https://<appLinksDomain>/zaproszenie/{token}.
        // Domena z gradle property appLinksDomain (android/gradle.properties,
        // -PappLinksDomain=... albo env ORG_GRADLE_PROJECT_appLinksDomain).
        // Bez domeny filtr dostaje nieużywany schemat, więc Android niczego nie weryfikuje.
        val appLinksDomain = (project.findProperty("appLinksDomain") as String?)?.trim().orEmpty()
        manifestPlaceholders["appLinksScheme"] = if (appLinksDomain.isEmpty()) "groupadmin" else "https"
        manifestPlaceholders["appLinksHost"] = appLinksDomain.ifEmpty { "applinks.disabled" }
    }

    signingConfigs {
        create("release") {
            if (keystorePropertiesFile.exists()) {
                keyAlias = keystoreProperties["keyAlias"] as String?
                keyPassword = keystoreProperties["keyPassword"] as String?
                storeFile = keystoreProperties["storeFile"]?.let { file(it) }
                storePassword = keystoreProperties["storePassword"] as String?
            }
        }
    }

    buildTypes {
        release {
            signingConfig = if (keystorePropertiesFile.exists()) {
                signingConfigs.getByName("release")
            } else {
                // Fallback na debug, żeby `flutter run --release` działało,
                // dopóki android/key.properties nie zostanie uzupełniony.
                signingConfigs.getByName("debug")
            }
        }
    }
}

flutter {
    source = "../.."
}
