import { ChildProcess, spawn } from 'child_process';
import dns from 'dns';
import fs from 'fs';
import https from 'https';
import net from 'net';
import os from 'os';
import { Client as SshClient } from 'ssh2';
import { TunnelStatus } from '../src/shared/types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 取得 trycloudflare.com 的兩台權威 DNS IP（kevin / dana），並行查詢完全不會污染任何遞迴 DNS 負快取 */
async function getCloudflareAuthNsIps(): Promise<string[]> {
  const hosts = ['kevin.ns.cloudflare.com', 'dana.ns.cloudflare.com'];
  const settled = await Promise.all(
    hosts.map((host) =>
      dns.promises
        .lookup(host, { family: 4 })
        .then((res) => res?.address || null)
        .catch(() => null)
    )
  );
  const ips = Array.from(new Set(settled.filter((ip): ip is string => Boolean(ip))));
  return ips.length > 0 ? ips : ['173.245.59.191', '173.245.58.110'];
}

/** 直接查詢單一權威 DNS，回傳 IP、'not_yet'（尚未發佈）或 'blocked'（防火牆阻擋 UDP 53） */
async function querySingleAuthoritativeDns(
  hostname: string,
  authNsIp: string,
  timeoutMs = 1500
): Promise<{ state: 'ready'; ip: string } | { state: 'not_yet' } | { state: 'blocked' }> {
  try {
    const resolver = new dns.promises.Resolver();
    resolver.setServers([authNsIp]);
    const res = await Promise.race([
      resolver
        .resolve4(hostname)
        .then((ips) =>
          ips.length > 0 ? ({ state: 'ready', ip: ips[0] } as const) : ({ state: 'not_yet' } as const)
        )
        .catch((err: NodeJS.ErrnoException) => {
          if (err?.code === 'ENOTFOUND' || err?.code === 'ENODATA') {
            return { state: 'not_yet' } as const;
          }
          return { state: 'blocked' } as const;
        }),
      sleep(timeoutMs).then(() => ({ state: 'blocked' } as const)),
    ]);
    return res;
  } catch {
    return { state: 'blocked' };
  }
}

/** 並行查詢所有權威 DNS，任一台先行發佈即立刻放行 */
async function queryAuthoritativeDns(
  hostname: string,
  authNsIps: string[],
  timeoutMs = 1500
): Promise<{ state: 'ready'; ip: string } | { state: 'not_yet' } | { state: 'blocked' }> {
  const results = await Promise.all(
    authNsIps.map((ip) => querySingleAuthoritativeDns(hostname, ip, timeoutMs))
  );
  const ready = results.find((r) => r.state === 'ready');
  if (ready) return ready;
  if (results.some((r) => r.state === 'not_yet')) return { state: 'not_yet' };
  return { state: 'blocked' };
}

/** 透過已知 IP（自訂 lookup，不碰 Windows OS DNS 快取）實測公網 HTTPS /api/health 回傳 200 */
function probeHealthEndpoint(
  baseUrl: string,
  overrideIp?: string,
  timeoutMs = 3000
): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const options: https.RequestOptions = { timeout: timeoutMs };
      if (overrideIp) {
        options.lookup = ((
          _hostname: string,
          opts: { all?: boolean } | ((err: NodeJS.ErrnoException | null, address: string, family: number) => void),
          cb?: (
            err: NodeJS.ErrnoException | null,
            address: string | Array<{ address: string; family: number }>,
            family?: number
          ) => void
        ) => {
          if (typeof opts === 'function') {
            opts(null, overrideIp, 4);
          } else if (opts && opts.all) {
            cb?.(null, [{ address: overrideIp, family: 4 }]);
          } else {
            cb?.(null, overrideIp, 4);
          }
        }) as https.RequestOptions['lookup'];
      }
      const req = https.get(`${baseUrl}/api/health`, options, (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      });
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
      req.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

export function getLocalLanIp(): string {
  const interfaces = os.networkInterfaces();
  const candidates: string[] = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    const lowerName = name.toLowerCase();
    const isVirtual =
      lowerName.includes('vethernet') ||
      lowerName.includes('vmware') ||
      lowerName.includes('virtualbox') ||
      lowerName.includes('docker') ||
      lowerName.includes('tailscale') ||
      lowerName.includes('loopback');

    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        if (!isVirtual) {
          candidates.unshift(addr.address);
        } else {
          candidates.push(addr.address);
        }
      }
    }
  }
  return candidates[0] || '127.0.0.1';
}

function resolveCloudflaredBinary(): string {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const cf = require('cloudflared') as { bin?: string };
    if (cf?.bin) {
      // 打包為 asar 時需指向 app.asar.unpacked 才能執行外部執行檔
      const unpackedBin = cf.bin.replace(/app\.asar([\\/])/i, 'app.asar.unpacked$1');
      if (fs.existsSync(unpackedBin)) {
        return unpackedBin;
      }
      if (fs.existsSync(cf.bin)) {
        return cf.bin;
      }
    }
  } catch {
    // fallback to system PATH
  }
  return 'cloudflared';
}

export interface TunnelCallbacks {
  onStatus: (status: TunnelStatus, url: string | null, error?: string) => void;
}

export class TunnelManager {
  private proc: ChildProcess | null = null;
  private sshClient: SshClient | null = null;
  private timeoutHandle: NodeJS.Timeout | null = null;
  private runId = 0;
  private currentUrl: string | null = null;
  private status: TunnelStatus = 'idle';

  getStatus(): TunnelStatus {
    return this.status;
  }

  getUrl(): string | null {
    return this.currentUrl;
  }

  start(port: number, callbacks: TunnelCallbacks): void {
    this.stop();
    const myRunId = ++this.runId;
    this.status = 'starting';
    this.currentUrl = null;
    callbacks.onStatus('starting', null);

    // 主通道：Cloudflare Quick Tunnel（搭配權威 DNS 無污染探測＋斷線自動重連）
    this.startCloudflare(port, myRunId, callbacks, 0);
  }

  private clearTimer(): void {
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
  }

  /**
   * 關鍵防負快取探測流程：
   * 1) 只向 Cloudflare 權威 DNS（kevin.ns.cloudflare.com）輪詢，絕不提早碰任何遞迴 DNS（避免觸發 60 秒 NXDOMAIN 負快取）。
   * 2) 一旦權威 DNS 發佈該子網域 IP，立即用該 IP（自訂 lookup）驗證 HTTPS /api/health 回傳 200。
   * 3) 若學校防火牆封鎖 UDP 53 導致無法直連權威 DNS，退回等待 8 秒後再做標準 HTTPS 探測。
   */
  private async waitUntilPublicReady(baseUrl: string, myRunId: number): Promise<boolean> {
    let hostname = '';
    try {
      hostname = new URL(baseUrl).hostname;
    } catch {
      return false;
    }

    const authNsIps = await getCloudflareAuthNsIps();
    // 單一隨機子網域最多等 35 秒；若 Cloudflare DNS 佇列塞車就提早重抽新網址，避免乾等數分鐘
    const deadline = Date.now() + 35000;
    let resolvedIp: string | undefined;
    let udpBlockedCount = 0;
    let udpFallbackMode = false;

    while (Date.now() < deadline) {
      if (this.runId !== myRunId) return false;

      const check = await queryAuthoritativeDns(hostname, authNsIps, 1500);
      if (this.runId !== myRunId) return false;

      if (check.state === 'ready') {
        resolvedIp = check.ip;
        break;
      }

      if (check.state === 'blocked') {
        udpBlockedCount++;
        if (udpBlockedCount >= 2) {
          udpFallbackMode = true;
          break;
        }
      } else {
        udpBlockedCount = 0;
      }

      await sleep(500);
    }

    if (this.runId !== myRunId) return false;

    // 若防火牆擋 UDP 53，稍候 15 秒讓 Cloudflare DNS 先行發佈後再透過系統網路探測 /api/health，避免提早污染負快取
    if (udpFallbackMode) {
      await sleep(15000);
      const fallbackDeadline = Date.now() + 30000;
      while (Date.now() < fallbackDeadline) {
        if (this.runId !== myRunId) return false;
        if (await probeHealthEndpoint(baseUrl, undefined, 3000)) {
          await sleep(500);
          return this.runId === myRunId;
        }
        await sleep(2500);
      }
      return false;
    }

    if (!resolvedIp) {
      return false;
    }

    // 權威 DNS 已發佈！用該 IP 驗證端對端 HTTPS /api/health（仍不污染 Windows DNS）
    for (let i = 0; i < 6; i++) {
      if (this.runId !== myRunId) return false;
      if (await probeHealthEndpoint(baseUrl, resolvedIp, 2500)) {
        // 權威 DNS 與 HTTPS 端點皆已就緒，留極短緩衝即可讓 5G 電信首次查詢一次命中
        await sleep(300);
        return this.runId === myRunId;
      }
      await sleep(700);
    }

    return false;
  }

  private startCloudflare(
    port: number,
    myRunId: number,
    callbacks: TunnelCallbacks,
    attempt: number
  ): void {
    const binary = resolveCloudflaredBinary();
    const targetUrl = `http://127.0.0.1:${port}`;
    const urlRegex = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
    let handledFailure = false;
    let foundCandidateUrl: string | null = null;
    let tunnelRegistered = false;
    let probeStarted = false;

    const handleFailure = (
      reason: string,
      retryMode: 'none' | 'rate_limit' | 'dns_slow'
    ) => {
      if (handledFailure || this.runId !== myRunId || this.status === 'ready') return;
      handledFailure = true;
      this.clearTimer();
      if (this.proc) {
        try {
          this.proc.kill();
        } catch {
          // ignore
        }
        this.proc = null;
      }

      if (retryMode !== 'none' && attempt < 2) {
        const delayMs = retryMode === 'dns_slow' ? 500 : (attempt + 1) * 2000;
        console.warn(
          `[Tunnel] ${reason}，${delayMs / 1000} 秒後自動重抽新網址（第 ${attempt + 2} 次）...`
        );
        this.timeoutHandle = setTimeout(() => {
          if (this.runId === myRunId) {
            this.startCloudflare(port, myRunId, callbacks, attempt + 1);
          }
        }, delayMs);
        return;
      }

      console.warn(`[Tunnel] Cloudflare 通道失敗（${reason}），嘗試備援公網通道 localhost.run...`);
      this.startLocalhostRun(port, myRunId, callbacks, reason);
    };

    const maybeStartProbe = (proc: ChildProcess) => {
      if (probeStarted || !foundCandidateUrl || !tunnelRegistered) return;
      probeStarted = true;
      const candidate = foundCandidateUrl;
      this.clearTimer();

      void this.waitUntilPublicReady(candidate, myRunId).then((ok) => {
        if (this.runId !== myRunId) return;
        if (ok && this.proc === proc) {
          this.currentUrl = candidate;
          this.status = 'ready';
          callbacks.onStatus('ready', candidate);
        } else if (!handledFailure && this.status !== 'ready') {
          handleFailure('Cloudflare DNS 發布較慢', 'dns_slow');
        }
      });
    };

    try {
      const proc = spawn(
        binary,
        ['tunnel', '--url', targetUrl, '--protocol', 'http2', '--no-autoupdate'],
        {
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        }
      );
      this.proc = proc;

      // 僅在連網址都還沒拿到／通道都沒註冊時才判定建立逾時
      this.timeoutHandle = setTimeout(() => {
        if (!probeStarted) {
          if (foundCandidateUrl) {
            tunnelRegistered = true;
            maybeStartProbe(proc);
          } else {
            handleFailure('建立逾時', 'dns_slow');
          }
        }
      }, 16000);

      let stderrTail = '';
      const handleOutput = (chunk: Buffer) => {
        if (this.runId !== myRunId) return;
        const text = chunk.toString('utf-8');
        stderrTail = (stderrTail + text).slice(-600);

        const match = text.match(urlRegex);
        if (match && !foundCandidateUrl) {
          foundCandidateUrl = match[0];
        }
        if (/Registered tunnel connection/i.test(text)) {
          tunnelRegistered = true;
        }

        if (foundCandidateUrl && tunnelRegistered) {
          maybeStartProbe(proc);
        }
      };

      proc.stdout?.on('data', handleOutput);
      proc.stderr?.on('data', handleOutput);

      proc.on('error', (err) => {
        handleFailure(err.message, 'none');
      });

      proc.on('exit', (code) => {
        if (this.proc === proc) this.proc = null;
        if (this.runId !== myRunId) return;

        if (this.status === 'ready') {
          console.warn(`[Tunnel] Cloudflare 通道中途斷線（代碼 ${code ?? 'unknown'}），正在自動重連...`);
          this.currentUrl = null;
          this.status = 'starting';
          callbacks.onStatus('starting', null);
          this.timeoutHandle = setTimeout(() => {
            if (this.runId === myRunId) {
              this.startCloudflare(port, myRunId, callbacks, 0);
            }
          }, 1500);
          return;
        }

        const is429 = /429|rate|limit|Tunnelstore/i.test(stderrTail);
        handleFailure(
          is429 ? 'Cloudflare 暫時限流 (429)' : `代碼 ${code ?? 'unknown'}`,
          is429 ? 'rate_limit' : 'none'
        );
      });
    } catch (err) {
      handleFailure(err instanceof Error ? err.message : String(err), 'none');
    }
  }

  private startLocalhostRun(
    port: number,
    myRunId: number,
    callbacks: TunnelCallbacks,
    primaryReason: string
  ): void {
    const conn = new SshClient();
    this.sshClient = conn;
    const urlRegex = /https:\/\/[a-z0-9-]+\.lhr\.life/i;

    const failAll = (fallbackReason: string) => {
      if (this.runId !== myRunId || this.currentUrl) return;
      this.clearTimer();
      this.status = 'error';
      callbacks.onStatus(
        'error',
        null,
        `公開連線暫時無法建立（${primaryReason} / ${fallbackReason}），已改用區域網路`
      );
    };

    this.timeoutHandle = setTimeout(() => {
      try {
        conn.end();
      } catch {
        // ignore
      }
      failAll('備援通道逾時');
    }, 10000);

    conn.on('keyboard-interactive', (_n, _i, _l, prompts, finish) => {
      finish(prompts.map(() => ''));
    });

    conn.on('ready', () => {
      if (this.runId !== myRunId) {
        conn.end();
        return;
      }

      conn.forwardIn('localhost', 80, (err) => {
        if (err) {
          failAll(`轉發失敗: ${err.message}`);
          return;
        }

        conn.shell(false, (shellErr, stream) => {
          if (shellErr || !stream) {
            failAll(`無法取得備援網址: ${shellErr?.message || 'stream error'}`);
            return;
          }

          const onData = (chunk: Buffer) => {
            if (this.runId !== myRunId) return;
            const text = chunk.toString('utf-8');
            const match = text.match(urlRegex);
            if (match && !this.currentUrl) {
              this.clearTimer();
              this.currentUrl = match[0];
              this.status = 'ready';
              callbacks.onStatus('ready', this.currentUrl);
            }
          };

          stream.on('data', onData);
          stream.stderr?.on('data', onData);
        });
      });
    });

    conn.on('tcp connection', (_info, accept, reject) => {
      if (this.runId !== myRunId) {
        reject();
        return;
      }
      const remoteStream = accept();
      const localSocket = net.connect(port, '127.0.0.1');

      remoteStream.pipe(localSocket);
      localSocket.pipe(remoteStream);

      localSocket.on('error', () => {
        try {
          remoteStream.end();
        } catch {
          // ignore
        }
      });
      remoteStream.on('error', () => {
        try {
          localSocket.end();
        } catch {
          // ignore
        }
      });
    });

    conn.on('error', (err) => {
      failAll(err.message);
    });

    conn.on('close', () => {
      if (this.sshClient === conn) this.sshClient = null;
      if (!this.currentUrl && this.runId === myRunId) {
        failAll('備援通道連線中斷');
      }
    });

    try {
      conn.connect({
        host: 'localhost.run',
        port: 22,
        username: 'nokey',
        readyTimeout: 8000,
        keepaliveInterval: 15000,
        keepaliveCountMax: 4,
        authHandler: ['none', 'keyboard-interactive'],
        tryKeyboard: true,
        hostVerifier: () => true,
      });
    } catch (err) {
      failAll(err instanceof Error ? err.message : String(err));
    }
  }

  stop(): void {
    this.runId++;
    this.clearTimer();

    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // ignore
      }
      this.proc = null;
    }

    if (this.sshClient) {
      try {
        this.sshClient.end();
      } catch {
        // ignore
      }
      this.sshClient = null;
    }

    this.currentUrl = null;
    this.status = 'idle';
  }
}
