const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  LiveCaptionService,
  CAPTION_PCM_CHUNK_BYTES,
} = require('../dist-electron/electron/liveCaption');
const { SettingsStore } = require('../dist-electron/electron/settings');
const {
  trimRollingCaption,
  measureCaptionUnits,
} = require('../dist-electron/src/shared/captionFormat');

class MockSocket {
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.bufferedAmount = 0;
    this.binaryType = '';
    this.sent = [];
    this.closed = false;
    this.listeners = { open: [], message: [], close: [] };
  }
  addEventListener(type, fn) {
    this.listeners[type].push(fn);
  }
  send(data) {
    this.sent.push(JSON.parse(data));
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.readyState = 3;
    for (const fn of this.listeners.close) fn({ code: 1000 });
  }
  emitOpen() {
    this.readyState = 1;
    for (const fn of this.listeners.open) fn();
  }
  emitMessage(obj) {
    const raw = JSON.stringify(obj);
    for (const fn of this.listeners.message) fn({ data: raw });
  }
  emitClose(code) {
    this.closed = true;
    this.readyState = 3;
    for (const fn of this.listeners.close) fn({ code });
  }
}

async function run() {
  // 1. SettingsStore backward compatibility + caption preferences persistence
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'soil-caption-settings-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'settings.json'),
      JSON.stringify({ geminiApiKey: 'AIza-legacy', geminiModel: 'gemini-4-hydrogen' }),
      'utf-8'
    );
    const store = new SettingsStore(tmpDir);
    const loaded = store.get();
    assert.equal(loaded.captionLanguage, 'zh-Hant');
    assert.equal(loaded.captionMicDeviceId, '');
    assert.equal(loaded.captionTerms, '');
    assert.equal(loaded.captionFastMode, false);
    assert.equal(loaded.captionPolishZh, false);

    const updated = store.update({
      captionLanguage: 'en',
      captionMicDeviceId: 'mic-usb-01',
      captionTerms: 'SOIL Class, 可視化與可識化',
      captionFastMode: true,
      captionPolishZh: true,
    });
    assert.equal(updated.captionLanguage, 'en');
    assert.equal(updated.captionMicDeviceId, 'mic-usb-01');
    assert.equal(updated.captionFastMode, true);
    assert.equal(updated.captionPolishZh, true);

    const reloaded = new SettingsStore(tmpDir).get();
    assert.equal(reloaded.captionLanguage, 'en');
    assert.equal(reloaded.captionTerms, 'SOIL Class, 可視化與可識化');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 2. LiveCaptionService lifecycle, audio buffering, language switching, fast & polish
  const events = [];
  const sockets = [];
  let polishResponseText = '大家好，今天有 3 個重點。';

  const mockFetch = async () => ({
    ok: true,
    json: async () => ({
      candidates: [
        {
          finishReason: 'STOP',
          content: { parts: [{ text: polishResponseText }] },
        },
      ],
    }),
  });

  const service = new LiveCaptionService(
    (ev) => events.push(ev),
    {
      openSocket: (url) => {
        const s = new MockSocket(url);
        sockets.push(s);
        return s;
      },
      fetchImpl: mockFetch,
    }
  );

  // Missing API key
  const noKey = service.start({ apiKey: '', language: 'zh-Hant' });
  assert.equal(noKey.ok, false);
  assert.match(noKey.error, /Gemini API Key/);

  // Start zh-Hant with fast + polish + terms
  const started = service.start({
    apiKey: 'AIza-test-key',
    language: 'zh-Hant',
    terms: 'SOIL Class',
    fast: true,
    polish: true,
  });
  assert.equal(started.ok, true);
  assert.equal(sockets.length, 1);

  // Queue PCM chunk before ready + ignore invalid chunk size
  service.sendAudio(new Uint8Array(CAPTION_PCM_CHUNK_BYTES).fill(7));
  service.sendAudio(new Uint8Array(100));

  const sock1 = sockets[0];
  sock1.emitOpen();
  assert.equal(sock1.sent.length, 1);
  assert.equal(sock1.sent[0].setup.model, 'models/gemini-4-live-translate');
  assert.equal(sock1.sent[0].setup.generationConfig.translationConfig.targetLanguageCode, 'zh-Hant');
  assert.equal(sock1.sent[0].setup.generationConfig.translationConfig.echoTargetLanguage, true);
  assert.match(sock1.sent[0].setup.systemInstruction.parts[0].text, /SOIL Class/);

  // Complete setup -> queued audio flushed
  sock1.emitMessage({ setupComplete: {} });
  assert.equal(sock1.sent.length, 2);
  assert.equal(sock1.sent[1].realtimeInput.audio.mimeType, 'audio/pcm;rate=16000');
  assert.ok(events.some((e) => e.type === 'ready' && e.language === 'zh-Hant'));

  // Fast caption preview for Mandarin before Live target arrives
  sock1.emitMessage({
    serverContent: {
      inputTranscription: { text: '大家好今天有三個重點', finished: true, languageCode: 'zh-TW' },
    },
  });
  assert.ok(
    events.some(
      (e) => e.type === 'caption-preview' && e.language === 'zh-Hant' && e.text === '大家好今天有三個重點'
    )
  );

  // Live target caption + polish (preserving number '3')
  sock1.emitMessage({
    serverContent: {
      outputTranscription: { text: '大家好今天有 3 個重點', finished: true },
      turnComplete: true,
    },
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.ok(
    events.some((e) => e.type === 'caption-polished' && e.text === '大家好，今天有 3 個重點。')
  );

  // Reject polish if numbers were altered by LLM
  events.length = 0;
  polishResponseText = '大家好，今天有 5 個重點。';
  sock1.emitMessage({
    serverContent: {
      outputTranscription: { text: '大家好今天有 3 個重點', finished: true },
      turnComplete: true,
    },
  });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(events.some((e) => e.type === 'caption-polished'), false);

  // Switch language to English seamlessly
  const switched = service.changeLanguage('en');
  assert.equal(switched.ok, true);
  assert.equal(sock1.closed, true);
  assert.equal(sockets.length, 2);
  const sock2 = sockets[1];
  sock2.emitOpen();
  assert.equal(sock2.sent[0].setup.generationConfig.translationConfig.targetLanguageCode, 'en');
  assert.equal(sock2.sent[0].setup.generationConfig.translationConfig.echoTargetLanguage, false);
  sock2.emitMessage({ setupComplete: {} });

  // 1008 fatal close notifies error and stops
  events.length = 0;
  sock2.emitClose(1008);
  assert.ok(events.some((e) => e.type === 'error'));
  assert.equal(service.isRunning(), false);

  // 3. Rolling caption window trimming (Chinese punctuation & English word boundaries)
  assert.equal(trimRollingCaption('短句子不裁切。', 42), '短句子不裁切。');
  const longZh =
    '但是如果講太多，他就會佔住。現在我先隨便亂講，如果說講很多，他好像也會遮住旁邊的東西。這樣子該怎麼辦呢？我先試試看';
  const trimmedZh = trimRollingCaption(longZh, 42);
  assert.ok(measureCaptionUnits(trimmedZh) <= 42, `expected <=42 units, got ${trimmedZh}`);
  assert.equal(trimmedZh.includes('但是如果講太多'), false);
  assert.ok(trimmedZh.endsWith('這樣子該怎麼辦呢？我先試試看'));

  const longEn =
    'Welcome everyone to our interactive class today. We will explore visual design principles and test how live rolling captions avoid overlapping the bottom toolbar cleanly.';
  const trimmedEn = trimRollingCaption(longEn, 42);
  assert.ok(measureCaptionUnits(trimmedEn) <= 42, `expected <=42 units, got ${trimmedEn}`);
  assert.equal(trimmedEn.includes('Welcome everyone'), false);
  assert.ok(trimmedEn.endsWith('bottom toolbar cleanly.'));

  console.log('LIVE_CAPTION_TEST_PASS');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
