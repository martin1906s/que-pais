# Política de Seguridad

La seguridad y privacidad de quienes juegan y contribuyen a **¡Qué País! Ecuador 3D (Crónicas de Carondelet)** es una prioridad.

---

## Versiones con soporte

Solo la rama principal (`main`) y la versión estable más reciente reciben correcciones de seguridad:

| Versión | Soporte de seguridad |
| ------- | -------------------- |
| `1.0.x` (última release / `main`) | Soportada |
| `< 1.0.0` | Sin soporte |

---

## Cómo reportar una vulnerabilidad

**Por favor, NO abras un Issue público ni un Pull Request público para reportar vulnerabilidades de seguridad.**

Si encuentras un problema de seguridad (por ejemplo: exposición accidental de secretos, ejecución de código malicioso en el WebView de Android, XSS, fallos en los flujos de GitHub Actions o vulnerabilidades críticas en dependencias), repórtalo de forma privada a través de **GitHub Private Vulnerability Reporting**:

1. Ve a la pestaña **Security** del repositorio en GitHub.
2. Haz clic en **Advisories** → **Report a vulnerability** (o accede directamente a [`/security/advisories/new`](https://github.com/martin1906s/Cronicas-de-Carondelet/security/advisories/new)).
3. Incluye en tu reporte:
   - Descripción clara del problema y su impacto potencial.
   - Pasos reproducibles o prueba de concepto mínima.
   - Plataforma afectada (Web, Android/Capacitor, CI/CD, etc.) y versión.
   - Sugerencia de mitigación si conoces una.

---

## Qué esperar después de reportar

- **Acuse de recibo:** Intentaremos confirmar la recepción de tu reporte en un plazo máximo de **72 horas**.
- **Evaluación y corrección:** Analizaremos la severidad, prepararemos un parche en una rama privada y coordinaremos la publicación de la nueva versión antes de divulgar detalles.
- **Reconocimiento:** Con tu permiso, te daremos crédito en las notas de la versión cuando el problema quede resuelto.

## Alcance

- El juego funciona principalmente **sin conexión** en el navegador o dentro de Android WebView (Capacitor) y almacena el progreso únicamente en `localStorage`.
- La manipulación local del guardado en el dispositivo propio del jugador (por ejemplo, editar `localStorage` para obtener monedas en modo un jugador) no se considera una vulnerabilidad de seguridad.
