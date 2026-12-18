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
  let running=false;
  const snapshot=()=>({isRunning:running,participants:[],roster:[],connection:{roomCode:'1234',publicUrl:'https://example.com',tunnelStatus:'idle'}});
  ipcMain.handle('settings:get',()=>({defaultRoster:[]}));
  ipcMain.handle('transcript:status',()=>({mode:'off',segmentCount:0,pendingChunks:0}));
  ipcMain.handle('session:recoverable',()=>false);
  ipcMain.handle('session:get',snapshot);
  const pat='sbp_fc'+'x'.repeat(36);
  const ref='abcdefghijklmnopqrst';
  ipcMain.handle('setup:projects',(_e,t)=>{
    assert.equal(t,pat);
    return [{name:'QA',ref,status:'ACTIVE_HEALTHY'}];
  });
  ipcMain.handle('setup:deploy',(_e,t,p,k)=>{
    assert.equal(t,pat);
    assert.equal(p,ref);
    assert.equal(k,'');
    return {key,mode:'new'};
  });
  ipcMain.handle('session:start',(_event,p)=>{
    assert.equal(p.profile,'https://abcdefghijklmnopqrst.supabase.co\n'+key);
    running=true;
    return snapshot();
  });
  ipcMain.handle('session:stop',()=>{running=false;return snapshot();});
  ipcMain.handle('session:listPending',()=>[]);
  const js = code => win.webContents.executeJavaScript(code);
  async function open() {
    win?.destroy();
    win = new BrowserWindow({show:false, webPreferences:{
      preload:path.resolve('dist-electron/electron/preload.js'),backgroundThrottling:false
    }});
    await win.loadFile(index,{hash:'/dashboard'});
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

    until(()=>document.querySelector('input[type=password]'))`);
  }
  await open();
  await js(`(async()=>{
    clickText('首次安裝');
    await until(()=>document.querySelector('input[placeholder^=sbp_]'));
    fill(document.querySelector('input[placeholder^=sbp_]'),'sbp_fc'+'x'.repeat(36));
    clickText('讀取專案清單');
    await until(()=>document.querySelector('select[aria-label="選擇專案"]'));
    const select=document.querySelector('select[aria-label="選擇專案"]');
    select.value='abcdefghijklmnopqrst';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    await until(()=>document.querySelector('input[placeholder^=https]').value==='https://abcdefghijklmnopqrst.supabase.co');
    [...document.querySelectorAll('button')].find(b=>b.textContent==='一鍵部署').click();
    await until(()=>document.body.innerText.includes('師生連線正常'));
    if(document.querySelector('input[placeholder^=sbp_]') || document.querySelector('input[type=password]').value!=='a'.repeat(64)) throw Error('credential mismatch');
    document.querySelector('details input[type=checkbox]').click();
    clickText('開始上課');
    await until(()=>document.body.innerText.includes('直接下課'));
    clickText('直接下課');
    await until(()=>document.body.innerText.includes('開始上課'));
  })()`);
  assert(fs.existsSync(file));
  assert(!fs.readFileSync(file).includes(key));
  await open();
  await js("until(()=>document.querySelector('input[type=password]').value==='a'.repeat(64))");
  await js("fill(document.querySelector('input[placeholder^=https]'),'https://zzzzzzzzzzzzzzzzzzzz.supabase.co')");
  assert.equal(await js("document.querySelector('input[type=password]').value"),'');
  await win.loadFile(index,{hash:'/overlay'});
  await assert.rejects(js("window.soilAPI.drawingKey('load')"));
  console.log('dashboard OK');
};
app.whenReady().then(run).then(()=>app.exit(0),err=>{console.error(err);app.exit(1);});
