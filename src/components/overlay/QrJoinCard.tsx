import React, { useEffect, useState } from 'react';
import { Check, Copy, GripVertical, Link2, Maximize2, RefreshCw, Wifi, X } from 'lucide-react';
import { ConnectionInfo } from '../../shared/types';
import { BrandLogo } from '../BrandLogo';
import { useDraggable } from '../../hooks/useDraggable';

interface QrJoinCardProps {
  visible: boolean;
  courseName: string;
  participantCount: number;
  connection: ConnectionInfo;
  onClose: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

export const QrJoinCard: React.FC<QrJoinCardProps> = ({
  visible,
  participantCount,
  connection,
  onClose,
  onHoverChange,
  onDragStateChange,
}) => {
  const [qr, setQr] = useState<{ joinUrl: string; dataUrl: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [expandedQr, setExpandedQr] = useState(false);
  const [useShortQr, setUseShortQr] = useState(false);
  const [waitingSec, setWaitingSec] = useState(0);
  const { dragHandleProps, transformStyle, isDragging } = useDraggable(visible, onDragStateChange);

  const isPublic = connection.activeUrlMode === 'public';
  const isVerifyingPublic = isPublic && connection.tunnelStatus === 'starting';

  useEffect(() => {
    if (!isVerifyingPublic) {
      setWaitingSec(0);
      return;
    }
    const startAt = Date.now();
    const timer = setInterval(() => {
      setWaitingSec(Math.floor((Date.now() - startAt) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isVerifyingPublic]);

  const fullJoinUrl = connection.publicUrl || '';
  const shortUrl = connection.shortUrl || '';
  const displayShortUrl = shortUrl.replace(/^https?:\/\//i, '');
  // 方案 1A：QR Code 預設走最穩原網址（不怕防火牆封鎖短網址站），老師可一鍵切換為短網址大格 QR
  const qrTargetUrl = useShortQr && shortUrl ? shortUrl : fullJoinUrl;
  const copyTargetUrl = shortUrl || fullJoinUrl;
  const qrDataUrl = qr?.joinUrl === qrTargetUrl ? qr.dataUrl : '';

  // 換新課堂時重置為預設原址 QR
  useEffect(() => {
    setUseShortQr(false);
  }, [fullJoinUrl]);

  useEffect(() => {
    if (!visible || !qrTargetUrl || isVerifyingPublic || !window.soilAPI) return;
    let cancelled = false;
    window.soilAPI.generateQrDataUrl(qrTargetUrl).then((dataUrl) => {
      if (!cancelled) setQr({ joinUrl: qrTargetUrl, dataUrl });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [visible, qrTargetUrl, isVerifyingPublic]);

  if (!visible) return null;

  const copyUrl = async (target = copyTargetUrl) => {
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        {...dragHandleProps}
        style={transformStyle}
        className={`pointer-events-auto fixed top-5 right-5 z-30 w-62 rounded-2xl bg-surface-lowest/96 text-on-surface border border-outline-variant/60 shadow-2xl backdrop-blur-xl p-3 cursor-grab active:cursor-grabbing select-none ${
          isDragging ? 'ring-2 ring-primary/40' : ''
        }`}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        title="按住卡片任意空白處即可拖曳移動"
      >
        {/* Slim Header */}
        <div className="flex items-center justify-between gap-1.5 mb-2">
          <div className="flex items-center gap-1 min-w-0">
            <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />
            <BrandLogo size="sm" showClassLabel={false} />
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container text-on-secondary-container px-2 py-0.5 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
              {participantCount} 人
            </span>
            <button
              type="button"
              onClick={() => setExpandedQr(true)}
              disabled={!qrDataUrl || (isPublic && connection.tunnelStatus === 'starting')}
              className="p-1 rounded-full hover:bg-surface-container text-outline hover:text-primary disabled:opacity-40"
              title="全螢幕放大 QR Code"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
              title="隱藏 QR 卡片（可隨時點下方「QR 掃碼」或按 Alt+Q 再打開）"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* HERO Full-Width QR Code (clean, no duplicate floating zoom badge) */}
        <button
          type="button"
          disabled={isPublic && connection.tunnelStatus === 'starting'}
          onClick={() => setExpandedQr(true)}
          className="relative w-full aspect-square rounded-xl bg-white border border-outline-variant/45 p-2 flex items-center justify-center mb-2 cursor-pointer disabled:cursor-default hover:border-primary/40 transition"
          title={
            isPublic && connection.tunnelStatus === 'starting'
              ? '正在驗證 4G/5G 公開網址，完成後即可掃描'
              : '點擊放大至全螢幕讓後排學生掃描'
          }
        >
          {isPublic && connection.tunnelStatus === 'starting' ? (
            <div className="flex flex-col items-center gap-2 text-primary px-2 text-center">
              <RefreshCw className="w-7 h-7 animate-spin" />
              <span className="text-xs font-semibold text-on-surface">
                驗證 4G/5G 公開連線中{waitingSec > 0 ? `（${waitingSec} 秒）` : '...'}
              </span>
              <span className="text-[10px] text-outline leading-snug">
                等 DNS 生效即顯示掃碼
                <br />
                急用可先點左下切「區域網路」
              </span>
            </div>
          ) : qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none"
            />
          ) : (
            <span className="text-xs text-outline">產生中...</span>
          )}
        </button>

        {/* Single Unified Info Footer: Room Code + Short URL (clean & zero clutter) */}
        <div className="rounded-xl bg-surface-low border border-outline-variant/45 overflow-hidden">
          <div className="px-3 py-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-on-surface-variant">課堂代碼</span>
            <span className="text-2xl font-bold font-mono tracking-[0.16em] text-primary leading-none">
              {connection.roomCode}
            </span>
          </div>

          <div className="border-t border-outline-variant/35 px-2.5 py-1.5 flex items-center justify-between gap-1.5">
            {shortUrl ? (
              <button
                type="button"
                onClick={() => void copyUrl(shortUrl)}
                className="w-full flex items-center justify-between gap-1.5 text-left hover:text-primary transition group"
                title={`點擊複製短網址：${shortUrl}`}
              >
                <span className="inline-flex items-center gap-1 min-w-0">
                  <Link2 className="w-3 h-3 text-primary shrink-0" />
                  <span className="font-mono text-xs font-bold text-primary truncate">
                    {displayShortUrl}
                  </span>
                </span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-on-surface-variant group-hover:text-primary shrink-0">
                  {copied ? <Check className="w-3 h-3 text-primary" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? '已複製' : '複製'}</span>
                </span>
              </button>
            ) : (
              <div className="w-full flex items-center justify-between gap-1.5 text-[11px]">
                <span className="inline-flex items-center gap-1 text-outline">
                  {connection.shortUrlStatus === 'creating' ? (
                    <>
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>短網址產生中…</span>
                    </>
                  ) : (
                    <>
                      <Wifi className="w-3 h-3" />
                      <span>4G/5G</span>
                    </>
                  )}
                </span>
                {fullJoinUrl && !(isPublic && connection.tunnelStatus === 'starting') && (
                  <button
                    type="button"
                    onClick={() => void copyUrl(fullJoinUrl)}
                    className="inline-flex items-center gap-1 text-on-surface-variant hover:text-primary font-medium transition whitespace-nowrap"
                    title={`複製加入連結：${fullJoinUrl}`}
                  >
                    {copied ? <Check className="w-3 h-3 text-primary" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? '已複製' : '複製連結'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {connection.tunnelStatus === 'error' && (
          <div className="mt-2 rounded-lg bg-tertiary-fixed/70 px-2.5 py-1.5 text-[10px] text-on-tertiary-fixed flex items-center justify-between gap-2">
            <span className="line-clamp-1">{connection.tunnelError || '公開網址連線失敗'}</span>
            <button
              type="button"
              onClick={() => window.soilAPI?.restartTunnel()}
              className="shrink-0 underline font-semibold"
            >
              重試
            </button>
          </div>
        )}
      </div>

      {/* Fullscreen Large QR Modal for Classroom Projection */}
      {expandedQr && qrDataUrl && (
        <div
          data-overlay-interactive="true"
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-on-surface/45 backdrop-blur-xs p-8"
          onClick={() => setExpandedQr(false)}
          onMouseEnter={() => onHoverChange(true)}
          onMouseLeave={() => onHoverChange(false)}
        >
          <div
            className="rounded-3xl bg-surface-lowest border border-outline-variant p-7 shadow-2xl text-center space-y-4 max-w-md w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <BrandLogo size="md" />
              <button
                type="button"
                onClick={() => setExpandedQr(false)}
                className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="rounded-2xl bg-white border border-outline-variant/50 p-3">
              <img
                src={qrDataUrl}
                alt="放大 QR Code"
                draggable={false}
                className="w-80 h-80 mx-auto object-contain"
              />
            </div>
            <div className="space-y-2.5">
              <div className="text-xs text-on-surface-variant">
                {shortUrl ? '手機掃碼或直接輸入下方短網址加入' : '手機掃碼或輸入課堂代碼加入'}
              </div>
              <div className="text-5xl font-bold font-mono tracking-[0.22em] text-primary">
                {connection.roomCode}
              </div>
              {shortUrl ? (
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void copyUrl(shortUrl)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-primary/[0.08] hover:bg-primary/[0.14] border border-primary/25 px-4 py-2.5 text-lg font-bold font-mono text-primary transition"
                    title="點擊複製短網址"
                  >
                    <Link2 className="w-4 h-4 shrink-0" />
                    <span>{displayShortUrl}</span>
                    {copied ? (
                      <Check className="w-4 h-4 shrink-0 text-secondary" />
                    ) : (
                      <Copy className="w-4 h-4 shrink-0 opacity-65" />
                    )}
                  </button>
                  <div className="flex items-center justify-center gap-3 text-[11px] text-outline">
                    <button
                      type="button"
                      onClick={() => setUseShortQr((v) => !v)}
                      className="hover:text-primary underline underline-offset-2 transition"
                    >
                      {useShortQr ? '切換為原址 QR（最穩）' : '切換為短址大格 QR'}
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => void copyUrl(fullJoinUrl)}
                      className="hover:text-primary underline underline-offset-2 transition"
                    >
                      複製原網址
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs font-mono text-outline truncate">
                  {fullJoinUrl && new URL(fullJoinUrl).origin}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
