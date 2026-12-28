# Guía de Contribución

Gracias por tu interés en contribuir a **¡Qué País! Ecuador 3D (Crónicas de Carondelet)**. Esta guía explica cómo proponer mejoras, reportar errores y enviar *Pull Requests* de forma ordenada.

Al participar en este proyecto aceptas cumplir nuestro [Código de Conducta](./CODE_OF_CONDUCT.md).

---

## 1. Flujo de trabajo

1. **Haz un Fork** del repositorio en tu cuenta de GitHub.
2. **Clona tu fork** e instala dependencias:
   ```bash
   git clone https://github.com/<tu-usuario>/Cronicas-de-Carondelet.git
   cd Cronicas-de-Carondelet
   bun install
   ```
3. **Crea una rama descriptiva** desde `main`:
   ```bash
   git checkout -b feat/mi-nueva-funcionalidad
   # o para correcciones:
   git checkout -b fix/corregir-colision-trole
   ```
4. **Implementa tus cambios** procurando mantenerlos acotados a un solo objetivo por *Pull Request*.
5. **Verifica localmente** que todo pase antes de subir tu rama:
   ```bash
   bun run lint   # Verificación de tipos TypeScript (0 errores)
   bun test       # Suite de pruebas unitarias
   bun run build  # Build de producción con Vite
   ```
6. **Abre un Pull Request** hacia `main` completando la plantilla de PR y describiendo claramente qué cambia y cómo probarlo.

---

## 2. Convenciones de commits

Seguimos el formato de [Conventional Commits](https://www.conventionalcommits.org/es/):

- `feat:` nueva característica o mejora funcional
- `fix:` corrección de un error
- `docs:` cambios solo en documentación
- `refactor:` reestructuración de código sin cambiar comportamiento
- `perf:` mejoras de rendimiento (FPS, memoria, carga)
- `test:` añadir o corregir pruebas
- `chore:` mantenimiento, dependencias o configuración de CI

Ejemplos:
```text
feat(mapa): agregar paradas del Trolebús al minimapa
fix(fisicas): corregir colisión vertical del helicóptero en peajes
docs: actualizar instrucciones de instalación local
```

> **Nota sobre releases:** El flujo automático de publicación en `main` incrementa la versión *patch* por defecto. Solo los mantenedores incluyen `#minor` o `#major` cuando corresponde a un cambio de versión mayor.

---

## 3. Reglas de código y estilo

- **TypeScript estricto:** Evita `any` innecesarios y asegúrate de que `bun run lint` finalice sin errores.
- **Sin secretos ni claves de API:** Nunca incluyas archivos `.env`, tokens, contraseñas, keystores (`.jks`, `.keystore`), `keystore.properties` ni rutas absolutas de tu máquina. El juego debe funcionar **100 % offline** sin API keys en tiempo de ejecución.
- **Interfaz limpia:** Utiliza iconos vectoriales de `lucide-react` en lugar de emojis dentro de la UI del juego.
- **Rendimiento 3D:** Cuida la cantidad de *draw calls*, geometrías y texturas para mantener una experiencia fluida tanto en web como en dispositivos Android.
- **Assets y propiedad intelectual:** No subas música, imágenes, voces ni modelos 3D con derechos de autor de terceros sin licencia compatible documentada. Consulta [`LICENSE-ASSETS.md`](./LICENSE-ASSETS.md).

---

## 4. Reportar bugs o proponer ideas

- Para reportar un error, usa la plantilla **Reporte de Bug** en la pestaña *Issues*.
- Para sugerir mecánicas o mejoras, usa la plantilla **Solicitud de Funcionalidad**.
- Para problemas de seguridad, **no** abras un Issue público: sigue [`SECURITY.md`](./SECURITY.md).
