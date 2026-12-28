# Guía de Contribución

Gracias por tu interés en contribuir a **¡Qué País! Ecuador 3D (Crónicas de Carondelet)**. Esta guía explica cómo reportar errores, enviar mejoras de código, aportar traducciones y crear mods para la comunidad.

Al participar en este proyecto aceptas cumplir nuestro [Código de Conducta](./CODE_OF_CONDUCT.md) y el esquema de doble licenciamiento (**GNU GPLv3** para código y **CC BY-NC-SA 4.0** para assets y contenido).

---

## 1. Control del Canon y Dirección Narrativa

Para preservar la coherencia histórica, artística y tonal del juego:

- **Las decisiones finales sobre la historia principal (canon), los capítulos oficiales, los personajes centrales y la dirección creativa pertenecen exclusivamente al creador del proyecto (`@martin1906s`).**
- Los aportes de corrección ortográfica, claridad histórica verificable, traducciones y mejoras técnicas son bienvenidos directamente en la rama principal.
- Si deseas proponer historias alternativas, misiones nuevas o cambios fuertes a la trama, abre primero un Issue para discutirlo o distribúyelo como un **mod comunitario** bajo `CC BY-NC-SA 4.0`.

---

## 2. Cómo reportar bugs

1. Revisa los [Issues existentes](https://github.com/martin1906s/que-pais/issues) para evitar duplicados.
2. Usa la plantilla **Reporte de Bug** indicando plataforma (Web / Android), dispositivo, pasos para reproducir y capturas/logs si aplica.
3. **Seguridad:** si el fallo expone credenciales o vulnerabilidades, **no** abras un Issue público — usa [`SECURITY.md`](./SECURITY.md).

---

## 3. Cómo aportar traducciones (`i18n`) y contenido sin tocar código

El contenido desacoplado vive en la carpeta [`/content`](./content/README.md) en formato JSON:

- **Textos e interfaz (`content/i18n/`):**
  1. Copia `content/i18n/es-EC.json` con el código del nuevo idioma (por ejemplo, `en.json` o `qu-EC.json`).
  2. Traduce los valores manteniendo intactas las claves JSON.
  3. Respeta el tono cultural y verifica que el JSON sea válido antes de abrir tu Pull Request.
- **Logros, voces y resúmenes históricos:** se encuentran en `content/achievements.json`, `content/voices.json` y `content/era-summaries.json`.

---

## 4. Cómo crear y compartir Mods

Gracias al doble licenciamiento (`GPLv3` + `CC BY-NC-SA 4.0`), la comunidad puede crear mods **no comerciales**:

- Puedes modificar modelos 3D en `/assets/models/` (respetando los presupuestos de triángulos y compresión con `gltfpack -cc -kn -km`) o crear packs de datos en `/content/`.
- Todo mod derivado que utilice assets o guiones del proyecto debe:
  1. Dar **atribución** clara a *Martín Simbaña (TinDev) — ¡Qué País! Ecuador 3D*.
  2. Distribuirse **sin fines comerciales** y bajo **CC BY-NC-SA 4.0** (y **GPLv3** si incluye código modificado).
  3. No usar el nombre oficial para hacerse pasar por una publicación oficial en tiendas.

---

## 5. Flujo de Pull Request (Código)

1. **Haz un Fork** de [`martin1906s/que-pais`](https://github.com/martin1906s/que-pais).
2. **Clona tu fork** e instala dependencias:
   ```bash
   git clone https://github.com/<tu-usuario>/que-pais.git
   cd que-pais
   bun install
   ```
3. **Crea una rama descriptiva** desde `main`:
   ```bash
   git checkout -b feat/mi-mejora
   # o para correcciones:
   git checkout -b fix/corregir-colision
   ```
4. **Verifica localmente** que todo pase antes de subir:
   ```bash
   bun run lint   # Verificación de tipos TypeScript (0 errores)
   bun test       # Suite de pruebas unitarias
   bun run build  # Build de producción con Vite
   ```
5. **Abre un Pull Request** hacia `main` completando la plantilla de PR.

### Convenciones de commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/es/):

- `feat:` nueva característica o mejora funcional
- `fix:` corrección de un error
- `perf:` mejoras de rendimiento (FPS, memoria, draw calls)
- `i18n:` traducciones y textos en `/content`
- `docs:` cambios de documentación
- `refactor:` reestructuración de código sin cambiar comportamiento
- `test:` pruebas unitarias o de integración
- `chore:` mantenimiento o CI

### Reglas de estilo y calidad

- **TypeScript limpio:** `bun run lint` debe pasar con 0 errores.
- **Sin secretos ni API keys:** el juego debe funcionar **100 % offline**. Nunca subas archivos `.env`, tokens, keystores (`.jks`, `.keystore`) ni rutas locales absolutas.
- **UI con iconos vectoriales:** usa `lucide-react` en lugar de emojis dentro del juego.
- **Optimización 3D:** cuida los *draw calls*, triángulos y `dispose()` de recursos WebGL para mantener fluidez en dispositivos Android.
- **Licencias de assets:** no incluyas música, imágenes ni modelos 3D de terceros sin licencia compatible con `CC BY-NC-SA 4.0`.
