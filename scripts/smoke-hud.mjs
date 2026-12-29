// Prueba de humo del HUD en modo libre, en tamaños de celular.
// Uso: con el servidor levantado (bun run dev), ejecutar `bun run smoke:hud` o
//      `node scripts/smoke-hud.mjs http://127.0.0.1:3000`.
// Falla si un botón queda fuera de la pantalla, escondido por desborde, o más chico de 36 px,
// o si el juego lanza un error. Necesita Edge o Chrome instalado (variable BROWSER para otra ruta).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = process.argv[2] ?? 'http://127.0.0.1:3000';
const SIZES = [
  [800, 360],
  [915, 412],
  [1180, 540],
];
const browser =
  process.env.BROWSER ??
  [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(existsSync);
if (!browser) throw new Error('No encontré Edge ni Chrome. Define la variable BROWSER.');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Localiza el motor del juego desde el árbol de React (solo para pruebas). */
const ENGINE = `(() => {
  const el = document.querySelector('canvas')?.parentElement;
  if (!el) return null;
  let fiber = el[Object.keys(el).find((k) => k.startsWith('__reactFiber'))];
  while (fiber) {
    for (let hook = fiber.memoizedState; hook && typeof hook === 'object' && 'next' in hook; hook = hook.next) {
      const value = hook.memoizedState?.current;
      if (value && value.callbacks && value.stats) return value;
    }
    fiber = fiber.return;
  }
  return null;
})()`;

/** Se ejecuta en la página: devuelve la lista de problemas del HUD. */
const CHECK = `(() => {
  const problems = [];
  const dock = document.querySelector('.hud-topbar .hud-dock');
  if (!dock) return ['no apareció la barra de modo libre'];
  if (dock.scrollWidth > dock.clientWidth + 1)
    problems.push('la barra de arriba se desborda (' + dock.scrollWidth + ' > ' + dock.clientWidth + ')');
  const buttons = [...document.querySelectorAll('.hud-topbar button, .cap, .hud-pause')]
    .filter((b) => b.offsetParent && !b.closest('.now-playing-drop'));
  for (const b of buttons) {
    const r = b.getBoundingClientRect();
    const name = b.getAttribute('aria-label') || b.textContent.trim() || b.className;
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
      problems.push('fuera de la pantalla: ' + name);
    if (r.width < 36 || r.height < 36)
      problems.push('muy chico (' + Math.round(r.width) + 'x' + Math.round(r.height) + '): ' + name);
  }
  return problems;
})()`;

async function checkSize([width, height]) {
  const port = 9300 + Math.floor(Math.random() * 600);
  const child = spawn(
    browser,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${mkdtempSync(join(tmpdir(), 'smoke-hud-'))}`,
      '--mute-audio',
      '--no-first-run',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  try {
    let page;
    for (let i = 0; i < 40 && !page; i++) {
      try {
        page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
      } catch {
        await sleep(250);
      }
    }
    if (!page) throw new Error('el navegador no respondió');

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve) => ws.addEventListener('open', resolve));
    const pending = new Map();
    const errors = [];
    let id = 0;
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) pending.get(msg.id)?.(msg);
      if (msg.method === 'Runtime.exceptionThrown')
        errors.push('error: ' + msg.params.exceptionDetails.exception?.description?.split('\n')[0]);
    });
    const send = (method, params = {}) =>
      new Promise((resolve) => {
        pending.set(++id, resolve);
        ws.send(JSON.stringify({ id, method, params }));
      });
    const run = async (expression) =>
      (await send('Runtime.evaluate', { expression, returnByValue: true })).result?.result?.value;
    const waitFor = async (expression, label) => {
      for (let i = 0; i < 60; i++) {
        if (await run(expression)) return;
        await sleep(1000);
      }
      throw new Error(`no llegó a ${label}`);
    };

    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Page.navigate', { url });
    await waitFor(`!!document.querySelector('canvas')`, 'cargar el juego');
    await run(`(() => {
      const key = 'cronicas_carondelet_save_v2';
      const save = JSON.parse(localStorage.getItem(key) || '{}');
      Object.assign(save, { disclaimerAccepted: true, tutorialSeen: true, passportCreated: true });
      localStorage.setItem(key, JSON.stringify(save));
      location.reload();
    })()`);
    await sleep(2000);
    await waitFor(`!!(${ENGINE})`, 'montar el motor');
    await run(`(() => { const e = ${ENGINE}; e.startNewGame(0, true); document.body.dataset.state = 'playing'; e.startFreeRoam(); })()`);
    await waitFor(`!!document.querySelector('.hud-topbar')`, 'el modo libre');
    await sleep(1500);

    const problems = [...(await run(CHECK))];
    await run(`document.querySelector('[aria-label="Subirse al vehículo"]')?.click()`);
    // En celular ese botón está oculto: se usa la rueda de vehículos.
    await run(`document.querySelector('[aria-label="Selector radial de vehículos"]')?.click()`);
    await sleep(600);
    await run(`[...document.querySelectorAll('.plate-slot')].find((b) => /taxi/i.test(b.textContent))?.click()`);
    await sleep(3000);
    problems.push(...(await run(CHECK)).map((p) => `en taxi: ${p}`));
    ws.close();
    return [...problems, ...errors];
  } finally {
    child.kill();
  }
}

let failed = false;
for (const size of SIZES) {
  const problems = [...new Set(await checkSize(size))];
  console.log(`${problems.length ? '✗' : '✓'} ${size.join('x')}`);
  for (const problem of problems) console.log(`    ${problem}`);
  if (problems.length) failed = true;
}
process.exit(failed ? 1 : 0);
