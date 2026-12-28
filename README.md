# ¡Qué País! Ecuador 3D — Crónicas de Carondelet

Videojuego 3D independiente **para un jugador (100 % offline)** de mundo abierto, ficción histórica y sátira cívica ambientado en el Ecuador. Desarrollado con tecnologías web modernas y compilable como aplicación nativa para Android mediante Capacitor.

> [!WARNING]
> **ADVERTENCIA DE SPOILERS:** Este repositorio contiene el código fuente completo y los archivos de datos narrativos del juego (`/content` y `/src/game`). Explorar estos archivos revelará capítulos históricos, finales, diálogos, logros ocultos y *Easter eggs* de la trama. Si quieres vivir la historia sin arruinarte sorpresas, juega primero antes de leer el código o los JSON de contenido.

> **Aviso de independencia:** *¡Qué País! Ecuador 3D / Crónicas de Carondelet* es una obra independiente de ficción histórica y sátira cívica. No representa ni está afiliada a ninguna entidad gubernamental, estatal ni partido político.

---

## Características principales

- **Historia por capítulos y modo libre:** Recorre 15 hitos históricos del Ecuador o explora libremente el mapa abierto con placas culturales interactivas.
- **Transporte público funcional:** Recorre Quito en el **Metro de Quito** subterráneo con sus estaciones o súbete al **Trolebús** con ruta real y paradas.
- **Vehículos y físicas andinas:** Conduce taxis, camionetas 4x4, helicóptero, lancha rápida y coches de madera (*Bajada Extrema de Fiestas de Quito*) con pendientes, lluvia, daños y taller *TecniCar 593*.
- **100 % offline y sin claves de API:** Voces en español ecuatoriano pregrabadas localmente, radio, música, efectos de sonido y guardado local en `localStorage`.
- **Arquitectura abierta para traducciones y mods:** Contenido textual y catálogos desacoplados en `/content` (JSON) para facilitar aportes comunitarios sin tocar el motor 3D.

---

## Estructura del repositorio (Doble Licenciamiento)

El repositorio separa estrictamente el **código fuente** de los **recursos creativos y datos de contenido**:

| Carpeta | Contenido | Licencia |
|---|---|---|
| `/src` | Código fuente, motor 3D (`Three.js`), físicas, IA e interfaz React | **GNU GPLv3** ([`LICENSE`](./LICENSE)) |
| `/assets` | Modelos 3D (`.glb`), retratos, texturas y tipografías | **CC BY-NC-SA 4.0** ([`LICENSE-ASSETS.md`](./LICENSE-ASSETS.md)) |
| `/content` | Archivos JSON desacoplados para textos (`i18n`), logros, voces y resúmenes históricos | **CC BY-NC-SA 4.0** ([`LICENSE-ASSETS.md`](./LICENSE-ASSETS.md)) |
| `/public/audio` | Clips de voz `es-EC` y audio offline | **CC BY-NC-SA 4.0** ([`LICENSE-ASSETS.md`](./LICENSE-ASSETS.md)) |
| `/android` | Proyecto nativo Capacitor / Gradle para compilar APK/AAB | **GNU GPLv3** ([`LICENSE`](./LICENSE)) |

---

## Tecnologías usadas

| Capa | Tecnología |
|---|---|
| Motor 3D | [Three.js](https://threejs.org/) (`three`) + modelos `.glb` optimizados con `gltfpack` |
| Interfaz | [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS 4](https://tailwindcss.com/), [Lucide Icons](https://lucide.dev/) |
| Bundler y Runtime | [Vite 8](https://vite.dev/) y [Bun](https://bun.sh/) |
| Móvil (Android) | [Capacitor 9](https://capacitorjs.com/) + Gradle |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml` y `release.yml`) |

---

## Instalación y compilación local

### Requisitos previos

- [Bun](https://bun.sh/) `>= 1.1` (recomendado) o Node.js `>= 22`
- Opcional para Android: Java 21 (Temurin) y Android Studio / Android SDK

### Pasos

1. **Clona el repositorio:**
   ```bash
   git clone https://github.com/martin1906s/que-pais.git
   cd que-pais
   ```

2. **Instala las dependencias:**
   ```bash
   bun install
   ```

3. **Inicia el servidor de desarrollo:**
   ```bash
   bun run dev
   ```
   Abre `http://localhost:3000` en tu navegador. El juego funciona **sin** configurar variables de entorno ni claves de API.

### Comandos disponibles

| Comando | Descripción |
|---|---|
| `bun run dev` | Levanta el servidor local de desarrollo en el puerto `3000` |
| `bun run lint` | Verifica tipos de TypeScript (`tsc --noEmit`) |
| `bun test` | Ejecuta la suite de pruebas unitarias |
| `bun run build` | Genera el bundle de producción en `dist/` |
| `bun run preview` | Previsualiza el build de producción localmente |
| `bun run android:sync` | Compila la web y sincroniza el proyecto Android con Capacitor |
| `bun run android:open` | Abre el proyecto Android en Android Studio |

---

## Cómo contribuir (Bugs, Traducciones y Mods)

¡Las contribuciones de la comunidad son bienvenidas! Puedes ayudar corrigiendo errores, optimizando el motor 3D, aportando traducciones en `/content/i18n/` o creando mods no comerciales.

1. Lee la guía completa en [`CONTRIBUTING.md`](./CONTRIBUTING.md) (incluye reglas para traducciones, mods y control del canon).
2. Revisa los [Issues abiertos](https://github.com/martin1906s/que-pais/issues) marcados con `help wanted` o `good first issue`.
3. Respeta nuestro [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).
4. Para reportar fallos de seguridad de forma privada, consulta [`SECURITY.md`](./SECURITY.md).

---

## Licencias (Resumen)

- **Código fuente (`/src`, `/android`, scripts):** [**GNU General Public License v3.0 (GPLv3)**](./LICENSE). Puedes estudiar, modificar y redistribuir el código, siempre manteniendo la licencia GPLv3 en obras derivadas.
- **Assets, audio, historia y contenido (`/assets`, `/content`, `public/audio/`):** [**CC BY-NC-SA 4.0**](./LICENSE-ASSETS.md). Puedes compartir, traducir y crear mods con atribución y bajo la misma licencia, **únicamente sin fines comerciales**. El uso comercial requiere autorización expresa del autor.
- **Política de privacidad:** Disponible en [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md).
