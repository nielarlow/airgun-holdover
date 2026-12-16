import java.util.Properties

plugins {
    id("com.android.application")
}

// The web app (one folder up from android/) is copied into the APK's assets on every build,
// so the APK and the website always run the same code.
val webRoot = rootProject.projectDir.parentFile
val webAssets = layout.buildDirectory.dir("generated/webassets").get().asFile
val syncWeb = tasks.register<Sync>("syncWeb") {
    from(webRoot) {
        include("index.html", "target.html", "manifest.webmanifest", "css/**", "js/**", "icons/**", "fonts/**")
    }
    into(File(webAssets, "www"))
}

val keyProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "com.niel.holdover"
    compileSdk = 37

    defaultConfig {
        // Never change the application ID or the signing key, or updates won't install over the old app.
        applicationId = "com.niel.holdover"
        minSdk = 24
        targetSdk = 36
        versionCode = 240
        versionName = "2.4.0"
    }

    signingConfigs {
        create("release") {
            if (keyProps.containsKey("storeFile")) {
                storeFile = rootProject.file(keyProps.getProperty("storeFile"))
                storePassword = keyProps.getProperty("storePassword")
                keyAlias = keyProps.getProperty("keyAlias")
                keyPassword = keyProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets["main"].assets.srcDir(webAssets)
}

tasks.named("preBuild") { dependsOn(syncWeb) }
