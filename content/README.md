# Carpeta `/content` — Datos, Traducciones (`i18n`) y Mods

Esta carpeta contiene los datos textuales y de configuración desacoplados del motor 3D (`/src`) en formato **JSON** para que la comunidad pueda aportar traducciones, correcciones históricas y mods sin necesidad de modificar código TypeScript.

> **Licencia:** Todos los archivos de `/content` están bajo **CC BY-NC-SA 4.0** (ver [`../LICENSE-ASSETS.md`](../LICENSE-ASSETS.md)).  
> **Spoilers:** Estos archivos contienen diálogos, resúmenes históricos y logros del juego.

## Estructura

- `i18n/es-EC.json` — Textos base en español ecuatoriano (frases de inicio y datos curiosos). Para proponer un nuevo idioma, copia este archivo como `<codigo-idioma>.json` (ej. `en.json` o `qu-EC.json`) manteniendo intactas las claves.
- `achievements.json` — Catálogo de logros, descripciones y recompensas.
- `era-summaries.json` — Resúmenes históricos, causas, figuras clave e impacto de cada capítulo.
- `voices.json` — Catálogo de líneas de voz de calle, tráfico, policía y radio por región del Ecuador.

## Validación antes de enviar un Pull Request

Después de editar cualquier archivo JSON, ejecuta:

```bash
bun run lint
bun test
bun run build
```
