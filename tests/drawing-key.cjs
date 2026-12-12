const { app, BrowserWindow, ipcMain } = require('electron');
const { registerDrawingKey } = require('../dist-electron/electron/drawingKey');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = fs.mkdtempSync(path.resolve('outputs/teacher-test-'));
app.setPath('userData', dir);
app.on('window-all-closed', () => {});
const index = path.resolve('dist/index.html');
const file = path.join(dir, 'drawing-teacher.enc');
const key = 'a'.repeat(64);
const run = async () => {
  let win;
  registerDrawingKey(() => win, index, dir);
  ipcMain.handle('displays:get', () => [{ id: 1, label: 'QA' }]);
  ipcMain.handle('screen:capture', () => 'data:image/jpeg;base64,' + fs.readFileSync('dist/soil-logo.jpg').toString('base64'));
  ipcMain.handle('qr:generate', () => '');
  const js = code => win.webContents.executeJavaScript(code);
  async function open() {
    win?.destroy();
    win = new BrowserWindow({show:false, webPreferences:{
      preload:path.resolve('dist-electron/electron/preload.js'),backgroundThrottling:false
    }});
    await win.loadFile(index,{hash:'/drawing-pilot'});
    await js(`window.until = async test => {
      for (let i=0; i<100; i++) {
        if (test()) return true;
        await new Promise(r=>setTimeout(r,50));
      }
      throw Error('UI timeout: '+document.body.innerText.slice(0,200));
    };
    window.clickText = s => [...document.querySelectorAll('button')].find(b=>b.textContent.includes(s)).click();
    window.fill = (el,value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);
      el.dispatchEvent(new Event('input',{bubbles:true}));
    };
    until(()=>document.querySelector('fieldset:not([disabled])'))`);
  }
  async function submit(remember, valid) {
    await js(`(async()=>{
      const original=window.fetch;
      window.fetch=async(url,opt)=>{
        if (!url.startsWith('https:')) return original(url,opt);
        if (!url.startsWith('https://abcdefghijklmnopqrst.supabase.co/functions/v1/soil-drawing/') ||
            opt.headers.get('x-soil-teacher')!=='a'.repeat(64)) throw Error('bad endpoint or key');
        return ${valid} ? Response.json({roomId:'test',joinToken:'qa',title:'QA',joined:0,submitted:0})
          : Response.json({error:'QA拒絕'},{status:401});
      };
      const project=document.querySelector('input[placeholder]');
      if(project)fill(project,'https://abcdefghijklmnopqrst.supabase.co/');
      const pass=document.querySelector('input[type=password]');
      if(pass) fill(pass,'a'.repeat(64));
      if(!${remember})document.querySelector('input[type=checkbox]').click();
      const inputs=document.querySelectorAll('input:not([type])');
      fill(inputs[0],'QA'); fill(inputs[1],'Draw');
      clickText('框選截圖');
      await until(()=>document.querySelector('img[src^="data:image/jpeg"]')?.naturalWidth);
      clickText('直接截整頁');
      await until(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.includes('建立課堂並派題')&&!b.disabled));
      clickText('建立課堂並派題');
      await until(()=>document.body.innerText.includes(${valid}?'停止作答':'QA拒絕'));
    })()`);
    if(valid) assert(await js("document.querySelector('a[href^=https]').href.startsWith('https://soil-class-drawing-pilot.chunyifish.chatgpt.site/?drawing=qa&')"));
  }
  await open();
  await submit(true,false);
  assert(!fs.existsSync(file));
  await open();
  await submit(false,true);
  assert(!fs.existsSync(file));
  await open();
  await submit(true,true);
  assert(!fs.readFileSync(file).includes(key));
  await open();
  assert(await js("document.body.innerText.includes('已記住教師授權碼')&&!document.querySelector('input[type=password]')"));
  await js("fill(document.querySelector('input[type=url]'),'https://example.org')");
  assert(await js("document.querySelector('input[type=password]').value===''"));
  await js("clickText('還原預設網址')");
  await submit(true,true);
  await open();
  await js("clickText('清除並重新輸入');until(()=>!!document.querySelector('input[type=password]'))");
  assert(!fs.existsSync(file));
  await js("window.soilAPI.drawingKey('save','b'.repeat(64))");
  await open();
  assert(await js("document.body.innerText.includes('hinfmupesrivsjecbtln.supabase.co')"));
  await js("window.soilAPI.drawingKey('clear')");
  await win.loadFile(index,{hash:'/other'});
  await assert.rejects(js("window.soilAPI.drawingKey('load')"),/僅限/);
  console.log('PASS: defaults, invalid key, shared PC, encrypted save, reopen, custom isolation, reuse, clear, route restriction');
};
app.whenReady().then(run).then(()=>app.exit(0)).catch(err=>{console.error(err);app.exit(1)});
