const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9236;
const URL = 'http://localhost:8777/index.html';

const chrome = new Deno.Command(CHROME, {
  args: ['--headless=new', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
    '--autoplay-policy=no-user-gesture-required', '--disable-background-networking', '--disable-component-update',
    '--no-first-run', '--no-default-browser-check', '--window-size=320,240', '--force-device-scale-factor=1',
    `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/dirmk2_${Date.now()}`, 'about:blank'],
  stdout: 'null', stderr: 'null',
}).spawn();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJSON(path) { const r = await fetch(`http://127.0.0.1:${PORT}${path}`); return await r.json(); }
let ok = false;
for (let i = 0; i < 60; i++) { try { await getJSON('/json/version'); ok = true; break; } catch { await sleep(200); } }
if (!ok) { console.log('CHROME_FAILED'); chrome.kill(); Deno.exit(1); }
let tab;
try { const r = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL)}`, { method: 'PUT' }); tab = await r.json(); }
catch { const r = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL)}`); tab = await r.json(); }
try { await fetch(`http://127.0.0.1:${PORT}/json/activate/${tab.id}`, { method: 'PUT' }); } catch { /* ignore */ }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0; const pending = new Map();
function send(method, params = {}) { return new Promise((resolve) => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); }); }
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } });
await new Promise((res) => ws.addEventListener('open', () => res()));
await send('Runtime.enable'); await send('Page.enable');
try { await send('Page.bringToFront'); } catch { /* ignore */ }

let ready = false;
for (let i = 0; i < 120; i++) { const r = await send('Runtime.evaluate', { expression: '!!(window.game&&window.game.scene)', returnByValue: true }); if (r?.result?.value === true) { ready = true; break; } await sleep(250); }
if (!ready) { console.log('GAME_NOT_READY'); ws.close(); chrome.kill(); Deno.exit(1); }

const expr = `(() => {
  const g = window.game;
  const found = [];
  g.scene.updateMatrixWorld(true);
  const PI = Math.PI;
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.userData || o.userData.dirMarker === undefined) return;
    const e = o.matrixWorld.elements;
    const y = e[13];
    const x = e[12], z = e[14];
    const isPlane = o.geometry && o.geometry.parameters && o.geometry.parameters.width === 1.6 && o.geometry.parameters.height === 2.0;
    if (isPlane) {
      let rotY = o.rotation.y;
      while (rotY < 0) rotY += 2 * PI;
      while (rotY >= 2 * PI) rotY -= 2 * PI;
      // material color
      const col = o.material ? o.material.color : null;
      found.push({ letter: o.userData.dirMarker, x: +x.toFixed(3), y: +y.toFixed(2), z: +z.toFixed(3), rotY: +rotY.toFixed(3), color: col ? [+col.r.toFixed(2), +col.g.toFixed(2), +col.b.toFixed(2)] : null });
    }
  });
  return { count: found.length, found };
})()`;
const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
if (r?.exceptionDetails) console.log('EXC', JSON.stringify(r.exceptionDetails).slice(0, 800));
else console.log(JSON.stringify(r?.result?.value, null, 2));

try { await fetch(`http://127.0.0.1:${PORT}/json/close/${tab.id}`); } catch { /* ignore */ }
ws.close(); chrome.kill();
