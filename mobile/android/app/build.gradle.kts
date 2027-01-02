plugins {
    id("com.android.application")
}

val generatedGameAssets = layout.buildDirectory.dir("generated/mobileAssets")

val syncGameAssets by tasks.registering(Sync::class) {
    // Preserve the game's directory structure under APK assets/game/.
    from(rootProject.layout.projectDirectory.dir("../../game"))
    into(generatedGameAssets.map { it.dir("game") })
}

android {
    namespace = "dz.tekhyat.n11"
    compileSdk = 35

    buildFeatures {
        buildConfig = true
    }

    defaultConfig {
        applicationId = "dz.tekhyat.n11"
        minSdk = 21
        targetSdk = 35
        versionCode = 150
        versionName = "1.5.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets.getByName("main").assets.srcDir(generatedGameAssets)

    packaging {
        resources {
            excludes += setOf("META-INF/DEPENDENCIES", "META-INF/LICENSE*", "META-INF/NOTICE*")
        }
    }
}

tasks.named("preBuild").configure {
    dependsOn(syncGameAssets)
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}
