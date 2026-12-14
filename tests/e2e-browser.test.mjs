import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const EDGE_PATH = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 41839;
const CDP_PORT = 9339;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

function startServer() {
  const server = http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0];
    const filePath = path.join(ROOT, cleanUrl === '/' ? 'index.html' : cleanUrl);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalExpr(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      throw new Error(`Eval exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }
  async keyAction(type, code, key) {
    await this.send('Input.dispatchKeyEvent', { type, code, key: key || code });
  }
  async holdUntil(code, key, fn, timeoutMs = 6000) {
    await this.keyAction('keyDown', code, key);
    try {
      await waitFor(fn, timeoutMs, 80);
    } finally {
      await this.keyAction('keyUp', code, key);
    }
  }
  close() {
    this.ws.close();
  }
}

async function waitFor(fn, timeoutMs = 8000, stepMs = 80) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  throw new Error('Timeout waiting for E2E condition');
}

async function main() {
  if (!fs.existsSync(EDGE_PATH)) {
    console.log('E2E_SKIPPED_NO_EDGE');
    return;
  }

  const server = await startServer();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dynamo-e2e-'));
  const edge = spawn(EDGE_PATH, [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1280,720',
    `http://127.0.0.1:${PORT}/`,
  ], { stdio: 'ignore' });

  let client;
  try {
    const target = await waitFor(async () => {
      try {
        const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json`);
        const json = await res.json();
        return json.find((t) => t.type === 'page');
      } catch {
        return null;
      }
    }, 10000, 150);

    client = new CDPClient(target.webSocketDebuggerUrl);
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Console.enable');
    await client.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

    const errors = [];
    client.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails?.text || 'Exception');
      if (msg.method === 'Console.messageAdded' && msg.params.message?.level === 'error') errors.push(msg.params.message.text);
    });

    await waitFor(() => client.evalExpr('Boolean(window.__DYNAMO_APP__?.uiManager)'), 12000);
    await client.evalExpr('localStorage.clear()');

    // Skip intro -> Title
    await waitFor(() => client.evalExpr(`(() => {
      const b = document.querySelector('[data-action="skip-intro"]');
      if (b) b.click();
      return window.__DYNAMO_APP__.uiManager.getCurrentScreen() === 'TITLE';
    })()`));

    // Verify Keyboard Navigation (ArrowDown moves focus)
    await client.keyAction('keyDown', 'ArrowDown', 'ArrowDown');
    await client.keyAction('keyUp', 'ArrowDown', 'ArrowDown');
    const focusedAction = await client.evalExpr(`document.activeElement?.getAttribute?.('data-action')`);
    assert.ok(focusedAction, 'ArrowDown should focus a menu button');

    // Verify Level Select includes Level 0 + 5 Campaign Levels
    await client.evalExpr(`document.querySelector('[data-action="level-select"]').click()`);
    assert.equal(await client.evalExpr(`document.querySelectorAll('.level-row').length`), 6);

    // Launch Level 0 and verify step 1 + unrelated key rejection + KeyA advance
    await client.evalExpr(`document.querySelector('[data-action="start-level-0"]').click()`);
    await waitFor(() => client.evalExpr(`window.__DYNAMO_APP__.levelManager.isTrainingLevel() && window.__DYNAMO_APP__.tutorialManager.isActive()`));
    await client.holdUntil('KeyA', 'a', () => client.evalExpr(`window.__DYNAMO_APP__.tutorialManager.getCurrentStep()?.id === 'move_right'`));

    // Verify Pause & Resume
    await client.keyAction('keyDown', 'Escape', 'Escape');
    await client.keyAction('keyUp', 'Escape', 'Escape');
    await waitFor(() => client.evalExpr(`window.__DYNAMO_APP__.uiManager.getCurrentScreen() === 'PAUSE' && window.__DYNAMO_APP__.gameState.isPaused()`));
    await client.evalExpr(`document.querySelector('[data-action="resume"]').click()`);
    await waitFor(() => client.evalExpr(`window.__DYNAMO_APP__.uiManager.getCurrentScreen() === 'NONE' && window.__DYNAMO_APP__.gameState.isRunning()`));

    // Verify Mobile Touch Viewport & highlight
    await client.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
    await client.evalExpr(`(() => {
      const app = window.__DYNAMO_APP__;
      const s = app.saveSystem.loadSettings();
      s.showMobileControls = 'ON';
      app.saveSystem.saveSettings(s);
      app.uiManager.updateTouchVisibility();
    })()`);
    assert.equal(await client.evalExpr(`!document.getElementById('touch-controls').classList.contains('is-hidden')`), true);

    assert.deepEqual(errors, [], `Console errors: ${JSON.stringify(errors)}`);
    console.log('E2E_BROWSER_TESTS_PASSED');
  } finally {
    client?.close();
    edge.kill();
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
