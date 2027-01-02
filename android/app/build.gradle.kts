plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }

val llave = System.getenv("LLAVE_FICHERO")?.let { file(it) }?.takeIf { it.exists() }

android {
    namespace = "org.laplaceta.punteroparty"
    compileSdk = 36
    defaultConfig {
        applicationId = "org.laplaceta.punteroparty"
        minSdk = 24
        targetSdk = 36
        versionCode = (System.getenv("VERSION_CODE") ?: "1").toInt()
        versionName = "1.0.$versionCode"
        buildConfigField("String", "WEB", "\"https://puntero-party.onrender.com\"")
    }
    buildFeatures { buildConfig = true }
    // play: la de Google Play, cobra en euros con Google. directo: la que se instala a mano, cobra en Placetas con el Banco.
    flavorDimensions += "canal"
    productFlavors {
        create("play") { dimension = "canal" }
        create("directo") { dimension = "canal"; applicationIdSuffix = ".directo" }
    }
    signingConfigs {
        if (llave != null) create("propia") {
            storeFile = llave
            storePassword = System.getenv("LLAVE_CLAVE")
            keyAlias = System.getenv("LLAVE_ALIAS")
            keyPassword = System.getenv("LLAVE_CLAVE")
        }
    }
    buildTypes { release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName(if (llave != null) "propia" else "debug") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    "playImplementation"("com.android.billingclient:billing:8.3.0")
}
