const assert = require('node:assert/strict');
const { shortenJoinUrl } = require('../dist-electron/electron/shortUrl');

const SAMPLE_LONG_URL =
  'https://chunyifish.github.io/SOIL-Class/plus/?session=12345678-1234-1234-1234-1234567890ab&api=https%3A%2F%2Fabcdefghijklmnopqrst.supabase.co&code=4829';

async function run() {
  // 1. Primary provider (is.gd) succeeds
  const calls1 = [];
  const res1 = await shortenJoinUrl(SAMPLE_LONG_URL, async (url) => {
    calls1.push(url);
    return { ok: true, text: async () => 'https://is.gd/soil7A\n' };
  });
  assert.equal(res1, 'https://is.gd/soil7A');
  assert.equal(calls1.length, 1);
  assert.match(calls1[0], /^https:\/\/is\.gd\/create\.php\?format=simple&url=/);

  // 2. Primary returns HTML error -> automatically falls back to tinyurl
  const calls2 = [];
  const res2 = await shortenJoinUrl(SAMPLE_LONG_URL, async (url) => {
    calls2.push(url);
    if (url.startsWith('https://is.gd/')) {
      return { ok: true, text: async () => '<html>Rate limit</html>' };
    }
    return { ok: true, text: async () => 'https://tinyurl.com/soilclass99' };
  });
  assert.equal(res2, 'https://tinyurl.com/soilclass99');
  assert.equal(calls2.length, 2);
  assert.match(calls2[1], /^https:\/\/tinyurl\.com\/api-create\.php\?url=/);

  // 3. Primary throws network error, secondary returns 500 -> graceful null
  const res3 = await shortenJoinUrl(SAMPLE_LONG_URL, async (url) => {
    if (url.startsWith('https://is.gd/')) throw new Error('blocked');
    return { ok: false, text: async () => 'error' };
  });
  assert.equal(res3, null);

  // 4. Rejects non-HTTP(S) URLs without calling network
  let called4 = false;
  const res4 = await shortenJoinUrl('javascript:alert(1)', async () => {
    called4 = true;
    return { ok: true, text: async () => 'https://is.gd/bad123' };
  });
  assert.equal(res4, null);
  assert.equal(called4, false);

  console.log('SHORT_URL_TEST_PASS');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
