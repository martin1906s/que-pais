# Guía Rápida para Publicar en Google Play — Crónicas de Carondelet

## 1. Comandos para generar builds
- **Sincronizar cambios web → Android:**
  ```bash
  bun run android:sync
  ```
- **APK de prueba (para instalar en tu celular/tablet):**
  ```bash
  cd android
  .\gradlew.bat assembleDebug
  ```
  Salida: `android/app/build/outputs/apk/debug/app-debug.apk`

- **AAB firmado de producción (lo que exige Google Play):**
  1. Abre `android/` en **Android Studio** (`bun run android:open`).
  2. Ve a **Build → Generate Signed App Bundle / APK → Android App Bundle**.
  3. Crea tu archivo `.jks` (keystore) y **guárdalo en un lugar seguro** (sin él no podrás actualizar la app).
  4. Sube el archivo `app-release.aab` a Google Play Console.

## 2. Formulario obligatorio en Google Play Console
- **Apps gubernamentales:** Selecciona **NO** (obra independiente de ficción).
- **Política de Privacidad:** Publica `PRIVACY_POLICY.md` en una URL pública (ej. GitHub Pages) y reemplaza el correo de ejemplo por el tuyo.
- **Seguridad de datos (Data Safety):** Declara que **no recopilas ni compartes datos de usuarios** (todo se guarda en `localStorage` local).
- **Clasificación de contenido (IARC):** Responde con honestidad:
  - Violencia: leve/caricaturesca (empujones y aturdimiento, sin sangre ni crueldad).
  - Temática: sátira política/ficción histórica y memoria cívica (probablemente resultará **12+ / Teen**).
  - Público objetivo: **13 años en adelante** (evita marcar niños menores de 13 para no activar el programa *Designed for Families*).
- **Dispositivos:** Compatible con teléfonos y tablets en **orientación horizontal** (`sensorLandscape`).

## 3. Recursos gráficos que te pedirá Play Console
- **Ícono 512×512 PNG** (puedes usar `src/assets/images/p_hero.jpg` convertido a PNG).
- **Gráfico de funciones 1024×500** (banner horizontal con el título *Crónicas de Carondelet*).
- **Mínimo 2 capturas de pantalla horizontales** de teléfono y (opcional/recomendado) 2 de tablet 7" y 10".

## 4. Revisión de 2 retratos pendientes
12 de los 14 retratos se generaron con el nuevo estilo semirrealista de novela gráfica. Por límite temporal de cuota de generación de imágenes, `p_periodista.jpg` y `p_defensor.jpg` usan versiones optimizadas de los retratos anteriores (512×512). Si deseas igualar su estilo más adelante, reemplaza esos dos archivos en `src/assets/images/` y vuelve a ejecutar `bun run android:sync`.
