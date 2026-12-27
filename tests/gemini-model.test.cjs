const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { SettingsStore } = require('../dist-electron/electron/settings');
const {
  testGeminiConnection,
  generateQuestionFromSlideImage,
  analyzeSlideForAutoQuestion,
  summarizeShortAnswers,
} = require('../dist-electron/electron/gemini');

function settingsDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soil-gemini-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('新安裝預設使用 Helium 並啟用快速原題判讀', (t) => {
  const dir = settingsDir(t);
  const store = new SettingsStore(dir);
  assert.equal(store.get().geminiModel, 'gemini-helium');
  assert.equal(store.get().fastAutoDetectModel, true);
  store.update({ defaultClassName: '自然課' });
  assert.equal(new SettingsStore(dir).get().geminiModel, 'gemini-helium');
});

for (const model of ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']) {
  test(`保留舊設定 ${model}，也可手動改用 Helium`, (t) => {
    const dir = settingsDir(t);
    fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({
      geminiModel: model, fastAutoDetectModel: false, geminiApiKey: 'test-key',
    }));
    const store = new SettingsStore(dir);
    assert.equal(store.get().geminiModel, model);
    store.update({ defaultClassName: '自然課' });
    const reopened = new SettingsStore(dir);
    assert.equal(reopened.get().geminiModel, model);
    reopened.update({ geminiModel: 'gemini-helium' });
    const saved = new SettingsStore(dir).get();
    assert.equal(saved.geminiModel, 'gemini-helium');
    assert.equal(saved.fastAutoDetectModel, false);
    assert.equal(saved.geminiApiKey, 'test-key');
  });
}

test('離線核對 SDK 送出的模型與思考層級', async (t) => {
  const requests = [];
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async (request) => {
    requests.push(await request.json());
    return Response.json({ output_text: JSON.stringify({
      title: '觀察到什麼？', status: 'needs_teacher', overview: '顏色改變',
    }) });
  };
  const apiKey = 'test-key';
  const model = new SettingsStore(settingsDir(t)).get().geminiModel;
  const slide = { apiKey, model, screenshotDataUrl: 'data:image/png;base64,AA==' };
  assert.equal((await testGeminiConnection(apiKey, model)).ok, true);
  await generateQuestionFromSlideImage({ ...slide, targetType: 'short_answer' });
  await analyzeSlideForAutoQuestion(slide);
  await summarizeShortAnswers({
    apiKey, model, questionTitle: '觀察到什麼？',
    responses: [{ studentName: '甲', text: '顏色改變' }],
  });
  await testGeminiConnection(apiKey, 'gemini-4-hydrogen');
  await testGeminiConnection(apiKey, 'gemini-3.5-flash-lite');
  assert.deepEqual(requests.map((r) => [r.model, r.generation_config.thinking_level]), [
    ['gemini-helium', 'low'],
    ['gemini-helium', 'low'],
    ['gemini-helium', 'low'],
    ['gemini-helium', 'low'],
    ['gemini-4-hydrogen', 'low'],
    ['gemini-3.5-flash-lite', 'minimal'],
  ]);
});
