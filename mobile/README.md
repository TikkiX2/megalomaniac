# Megalomaniac — App interna Android

Shell nativo Android (Capacitor 9) que carga la app web Laravel-Inertia de producción como app interna (sideload/MDM, sin Play Store).

## Datos

- **appId:** `space.tikkix2.megalomaniac`
- **appName:** `Megalomaniac`
- **URL remota:** `https://megalomaniac.tikkix2.space/dashboard` (por defecto)
- **Versión:** `1.0.0` (versionCode `1`)
- **Min SDK:** 26 · **Compile/Target SDK:** 37
- **Requiere Node 24+** para el CLI de Capacitor 9.

## Estructura

- `capacitor.config.ts`: configuración de la app y URL remota. Se puede sobreescribir con `CAPACITOR_SERVER_URL` al hacer `cap sync`.
- `www/index.html`: pantalla local de error/offline con reintento (configurada como `server.errorPath`). El reintento apunta a la URL de producción; si se cambia la URL remota, actualizar también `www/index.html`.
- `assets/logo.svg`: Sello de la Agencia usado para generar iconos y splash.
- `android/`: proyecto nativo Gradle (el APK se compila acá).
- `scripts/generate-pwa-icons.mjs`: regenera los iconos PWA/apple-touch de `public/` desde `assets/logo.svg`.

## Comportamiento nativo

- Carga remota: las actualizaciones de la web se ven sin recompilar el APK; sólo cambios de shell nativo requieren nuevo APK.
- Botón atrás: navega el historial del WebView; en la raíz sale de la app.
- Errores de conexión: muestra `www/index.html` con botón **Reintentar**.
- Tema nativo: status/navigation bar y splash en Ember `#1C0F0F`.
- Los links externos se abren en el navegador del sistema por comportamiento de Capacitor.
- Sin push, biometría ni OAuth especial en esta versión. Los flujos OAuth de terceros dentro del WebView pueden ser rechazados por el proveedor (Google); si se usan en mobile, hay que agregar Chrome Custom Tabs + deep link.

## Build

### GitHub Actions (recomendado)

Workflow `.github/workflows/android.yml`:

- Manual: **Actions → Android internal APK → Run workflow**.
- Tag: `android-v*` (por ejemplo `android-v1.0.0`).
- Genera y sube el artifact **`megalomaniac-android-debug`** con `app-debug.apk` (retención 30 días).

El APK debug es instalable para distribución interna. Para un APK release firmado hay que configurar un keystore y secrets de firma en el workflow (no incluido).

### Local (Android Studio / Gradle)

Requiere JDK 21 y Android SDK 37:

```bash
cd mobile
npm ci
npx cap sync android
cd android
./gradlew assembleDebug
```

APK generado: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

## Iconos

Los recursos Android ya están generados en `android/app/src/main/res`. Para regenerarlos tras cambiar `assets/logo.svg`:

```bash
cd mobile
npx capacitor-assets generate --android \
  --assetPath assets \
  --iconBackgroundColor '#F2E4C8' --iconBackgroundColorDark '#F2E4C8' \
  --splashBackgroundColor '#1C0F0F' --splashBackgroundColorDark '#1C0F0F' \
  --logoSplashScale 0.3
```

Para regenerar iconos PWA (`public/icons`, `public/apple-touch-icon.png`):

```bash
cd mobile
npm run icons:pwa
```

## Verificación

```bash
cd mobile
npm run types
```

La compilación del APK se valida en GitHub Actions (este entorno Linux no tiene Android SDK/JDK).
