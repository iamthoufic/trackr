plugins { id("com.android.application") }

android {
    namespace = "io.github.iamthoufic.trackr"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.iamthoufic.trackr"
        minSdk = 26 // Android 8
        targetSdk = 37 // Android 17
        versionCode = 1 // must go up by one for every release
        versionName = "1.0.0"
        // The site this app shows. Its /.well-known/assetlinks.json must list the signing key's fingerprint.
        manifestPlaceholders["host"] = "trackr-board.vercel.app"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint { abortOnError = true }
}

dependencies { implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0") }
