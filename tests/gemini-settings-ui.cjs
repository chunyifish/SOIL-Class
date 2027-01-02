// Run after build: node tests/gemini-settings-ui.cjs
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');

const helium = 'gemini-helium';
const flash = 'gemini-3.5-flash-lite';

if (!process.versions.electron) {
  const dir = fs.mkdtempSync(path.resolve('outputs', 'gemini-ui-'));
  console.log(dir);
  for (const [expected, next] of [[helium, flash], [flash, helium], [helium]]) {
    const result = spawnSync(require('electron'), [__filename, dir, expected, next || ''], {
      stdio: 'inherit', timeout: 30000,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0);
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'data', 'settings.json'), 'utf8'));
    assert.equal(saved.geminiModel, next || expected);
    console.log('PASS', expected, '=>', saved.geminiModel, 'PID', result.pid);
  }
} else {
  const { app, BrowserWindow, dialog } = require('electron');
  const [dir, expected, next] = process.argv.slice(2);
  assert.ok(path.basename(dir).startsWith('gemini-ui-'));
  app.setPath('userData', dir);
  function fail(error) {
    console.error(error);
    app.exit(1);
  }
  dialog.showErrorBox = (_, error) => fail(error);
  require('../dist-electron/electron/main');

  async function checkWindow() {
    await app.whenReady();
    const win = BrowserWindow.getAllWindows()[0];
    const view = win.webContents;
    const run = (code) => view.executeJavaScript(code);
    async function waitFor(code) {
      for (let i = 0; i < 80; i++) {
        const value = await run(code);
        if (value) return value;
        await delay(75);
      }
      throw new Error('Timeout: ' + code);
    }
    async function click(text) {
      const point = await waitFor(`(() => {
        const b = [...document.querySelectorAll('button')].find(el =>
          el.getBoundingClientRect().width && !el.disabled &&
          (el.innerText.trim() === ${JSON.stringify(text)} ||
           el.querySelector('span.font-mono')?.textContent === ${JSON.stringify(text)}));
        if (!b) return null;
        b.scrollIntoView({block:'center'});
        const r = b.getBoundingClientRect();
        const x = Math.round(r.x + r.width / 2), y = Math.round(r.y + r.height / 2);
        return b.contains(document.elementFromPoint(x,y)) && {x,y};
      })()`);
      for (const type of ['mouseDown', 'mouseUp']) {
        view.sendInputEvent({ type, ...point, button: 'left', clickCount: 1 });
      }
      await delay(150);
    }
    const selected = `[...document.querySelectorAll('button.border-primary span.font-mono')].map(el=>el.textContent).join(',')`;
    async function open(model) {
      await waitFor(`document.body.innerText.includes('模型：${model}')`);
      await click('設定');
      await waitFor(`(${selected}) === '${model}'`);
      const options = await run(`[...document.querySelectorAll('button span.font-mono')].map(el=>el.textContent)`);
      assert.deepEqual(options, [helium, flash]);
    }
    await new Promise(resolve => view.once('did-finish-load', resolve));
    await open(expected);
    if (next) {
      await click(next);
      await waitFor(`(${selected}) === '${next}'`);
      await click('儲存設定');
      await waitFor(`!(${selected})`);
      await open(next);
    }
    view.debugger.attach('1.3');
    const shot = await view.debugger.sendCommand('Page.captureScreenshot', { format: 'png' });
    view.debugger.detach();
    const png = Buffer.from(shot.data, 'base64');
    assert.ok(png.length > 1000);
    fs.writeFileSync(path.join(dir, (next || 'restart') + '.png'), png);
    await click('取消');
    win.close();
  }
  checkWindow().catch(fail);
}
