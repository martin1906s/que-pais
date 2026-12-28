# ¡Qué País! Ecuador 3D — Crónicas de Carondelet

Videojuego 3D independiente de mundo abierto, ficción histórica y sátira cívica ambientado en el Ecuador. Desarrollado con tecnologías web modernas y compilable como aplicación nativa para Android mediante Capacitor.

> **Aviso:** *¡Qué País! Ecuador 3D / Crónicas de Carondelet* es una obra independiente de ficción histórica y sátira cívica. No representa ni está afiliada a ninguna entidad gubernamental, estatal ni partido político.

---

## Características principales

- **Mundo abierto ecuatoriano en 3D:** Explora lugares icónicos del país con tráfico dinámico, ciclo día/noche, clima, placas históricas interactivas y urbanización detallada.
- **Transporte público funcional:** Recorre Quito en el **Metro de Quito** subterráneo con sus estaciones o súbete al **Trolebús** con ruta sobre la calzada y paradas reales.
- **Vehículos y físicas andinas:** Conduce taxis, camionetas 4x4, helicóptero, lancha rápida y coches de madera con pendientes, derrape por lluvia, daños y taller *TecniCar 593*.
- **Eventos y minijuegos:** Bajada extrema en coches de madera (*Fiestas de Quito*), carreras callejeras, sistema de búsqueda policial con patrullas y helicóptero, modo foto y teléfono táctil 3D.
- **100 % offline y sin claves de API en ejecución:** Voces en español ecuatoriano pregrabadas localmente, música, efectos de sonido y guardado local en `localStorage`.
- **Web y Android:** Controles adaptados para teclado/ratón y pantallas táctiles, listo para empaquetar en APK/AAB con Capacitor.

---

## Tecnologías usadas

| Capa | Tecnología |
|---|---|
| Motor 3D | [Three.js](https://threejs.org/) (`three`) + modelos `.glb` optimizados |
| Interfaz | [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS 4](https://tailwindcss.com/), [Lucide Icons](https://lucide.dev/) |
| Bundler y Runtime | [Vite 8](https://vite.dev/) y [Bun](https://bun.sh/) |
| Móvil (Android) | [Capacitor 9](https://capacitorjs.com/) + Gradle |
| CI/CD | GitHub Actions (`.github/workflows/ci.yml` y `release.yml`) |

---

## Cómo correrlo en local

### Requisitos previos

- [Bun](https://bun.sh/) `>= 1.1` (recomendado) o Node.js `>= 22`
- Opcional para compilar en Android: Java 21 (Temurin) y Android Studio / Android SDK

### Instalación y ejecución (Web)

1. **Clona el repositorio:**
   ```bash
   git clone https://github.com/martin1906s/Cronicas-de-Carondelet.git
   cd Cronicas-de-Carondelet
   ```

2. **Instala las dependencias:**
   ```bash
   bun install
   ```

3. **(Opcional) Configura variables de entorno:**
   El juego funciona sin configuración adicional. Si necesitas ejecutar scripts auxiliares (como regeneración offline de voces o firma Android), copia `.env.example` a `.env`:
   ```bash
   cp .env.example .env
   ```

4. **Inicia el servidor de desarrollo:**
   ```bash
   bun run dev
   ```
   Abre `http://localhost:3000` en tu navegador.

### Comandos útiles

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

## Cómo contribuir

Las contribuciones de la comunidad son bienvenidas. Antes de abrir un *Pull Request*:

1. Lee la guía en [`CONTRIBUTING.md`](./CONTRIBUTING.md).
2. Respeta nuestro [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md).
3. Para reportar fallos de seguridad de forma responsable, revisa [`SECURITY.md`](./SECURITY.md).

---

## Licencia (Modelo Dual)

Este repositorio utiliza una **licencia dual** para separar el código fuente de los recursos artísticos y de marca:

- **Código fuente:** Licenciado bajo la [**Licencia MIT**](./LICENSE). Puedes estudiar, modificar y reutilizar el código respetando el aviso de copyright.
- **Assets originales y marca:** **Todos los derechos reservados** — consulta [`LICENSE-ASSETS.md`](./LICENSE-ASSETS.md). Los modelos 3D, retratos, texturas, música, voces, logotipos y el nombre del juego **no** pueden redistribuirse ni usarse comercialmente sin permiso previo por escrito.
- **Política de privacidad:** Disponible en [`PRIVACY_POLICY.md`](./PRIVACY_POLICY.md).
