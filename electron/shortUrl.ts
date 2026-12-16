export type ShortUrlFetch = typeof fetch;

interface ShortenerProvider {
  name: string;
  buildUrl: (longUrl: string) => string;
  validate: (text: string) => boolean;
  timeoutMs: number;
}

const PROVIDERS: ShortenerProvider[] = [
  {
    name: 'is.gd',
    buildUrl: (longUrl) => `https://is.gd/create.php?format=simple&url=${encodeURIComponent(longUrl)}`,
    validate: (text) => /^https:\/\/is\.gd\/[A-Za-z0-9_-]{3,32}$/.test(text),
    timeoutMs: 3000,
  },
  {
    name: 'tinyurl',
    buildUrl: (longUrl) => `https://tinyurl.com/api-create.php?url=${encodeURIComponent(longUrl)}`,
    validate: (text) => /^https:\/\/tinyurl\.com\/[A-Za-z0-9_-]{3,32}$/.test(text),
    timeoutMs: 3500,
  },
];

/**
 * 以免註冊短網址服務（is.gd 優先、tinyurl.com 備援）縮短課堂加入網址。
 * 任一異常或逾時皆靜默退回 null，絕不影響原本 GitHub Pages 掃碼開課。
 */
export async function shortenJoinUrl(
  longUrl: string,
  fetchImpl: ShortUrlFetch = fetch
): Promise<string | null> {
  let parsed: URL;
  try {
    parsed = new URL(longUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  for (const provider of PROVIDERS) {
    try {
      const response = await fetchImpl(provider.buildUrl(longUrl), {
        method: 'GET',
        headers: { Accept: 'text/plain' },
        signal: AbortSignal.timeout(provider.timeoutMs),
      });
      if (!response.ok) continue;
      const candidate = (await response.text()).trim();
      if (provider.validate(candidate) && candidate.length < longUrl.length) {
        return candidate;
      }
    } catch {
      // 單一短網址服務逾時或被封鎖時自動嘗試備援
    }
  }

  return null;
}
