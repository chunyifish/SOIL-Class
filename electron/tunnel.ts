import { ChildProcess, spawn } from 'child_process';
import fs from 'fs';
import net from 'net';
import os from 'os';
import { Client as SshClient } from 'ssh2';
import { TunnelStatus } from '../src/shared/types';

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

  start(port: number, callbacks: TunnelCallbacks): void {
    this.stop();
    const myRunId = ++this.runId;
    this.status = 'starting';
    this.currentUrl = null;
    callbacks.onStatus('starting', null);

    // 主通道：Cloudflare Quick Tunnel（遇暫時性 429 自動重試 2 次，最後備援 localhost.run）
    this.startCloudflare(port, myRunId, callbacks, 0);
  }

  private clearTimer(): void {
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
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

    const handleFailure = (reason: string, isTransientRateLimit: boolean) => {
      if (handledFailure || this.runId !== myRunId || this.currentUrl) return;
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

      if (isTransientRateLimit && attempt < 2) {
        const delayMs = (attempt + 1) * 2000;
        console.warn(`[Tunnel] Cloudflare 暫時限流，${delayMs / 1000} 秒後自動重試（第 ${attempt + 2} 次）...`);
        this.timeoutHandle = setTimeout(() => {
          if (this.runId === myRunId) {
            this.startCloudflare(port, myRunId, callbacks, attempt + 1);
          }
        }, delayMs);
        return;
      }

      console.warn(`[Tunnel] Cloudflare 通道失敗（${reason}），自動切換備援公網通道 localhost.run...`);
      this.startLocalhostRun(port, myRunId, callbacks, reason);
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

      this.timeoutHandle = setTimeout(() => {
        handleFailure('建立逾時', false);
      }, 14000);

      let stderrTail = '';
      const handleOutput = (chunk: Buffer) => {
        if (this.runId !== myRunId) return;
        const text = chunk.toString('utf-8');
        stderrTail = (stderrTail + text).slice(-600);
        const match = text.match(urlRegex);
        if (match && !this.currentUrl) {
          const foundUrl = match[0];
          this.clearTimer();
          this.currentUrl = foundUrl;
          // 稍候 1.5 秒待 Cloudflare DNS 同步完成再顯示就緒，避免學生秒掃出現 DNS 尚未生效
          this.timeoutHandle = setTimeout(() => {
            if (this.runId !== myRunId) return;
            this.status = 'ready';
            callbacks.onStatus('ready', foundUrl);
          }, 1500);
        }
      };

      proc.stdout?.on('data', handleOutput);
      proc.stderr?.on('data', handleOutput);

      proc.on('error', (err) => {
        handleFailure(err.message, false);
      });

      proc.on('exit', (code) => {
        if (this.proc === proc) this.proc = null;
        if (!this.currentUrl && this.runId === myRunId) {
          const is429 = /429|rate|limit|Tunnelstore/i.test(stderrTail);
          handleFailure(
            is429 ? 'Cloudflare 暫時限流 (429)' : `代碼 ${code ?? 'unknown'}`,
            is429
          );
        }
      });
    } catch (err) {
      handleFailure(err instanceof Error ? err.message : String(err), false);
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
    }, 12000);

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

        conn.shell({ term: 'vt100' }, (shellErr, stream) => {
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
        readyTimeout: 10000,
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
