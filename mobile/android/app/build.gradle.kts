plugins {
    id("com.android.application")
}

val generatedGameAssets = layout.buildDirectory.dir("generated/mobileAssets")

val syncGameAssets by tasks.registering(Sync::class) {
    from(rootProject.layout.projectDirectory.dir("../../game"))
    into(generatedGameAssets.map { it.dir("game") })
}

android {
    namespace = "dz.tekhyat.n11"
    compileSdk = 35

    defaultConfig {
        applicationId = "dz.tekhyat.n11"
        minSdk = 26
        targetSdk = 35
        versionCode = 130
        versionName = "1.3.0"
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
    implementation("androidx.core:core:1.15.0")
}
