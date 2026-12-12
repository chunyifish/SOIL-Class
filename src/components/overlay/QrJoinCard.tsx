import React, { useEffect, useState } from 'react';
import { Check, Copy, GripVertical, Maximize2, RefreshCw, Wifi, X } from 'lucide-react';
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

  const activeBaseUrl =
    connection.activeUrlMode === 'public' && connection.publicUrl
      ? connection.publicUrl
      : connection.lanUrl;
  const joinUrl = activeBaseUrl ? `${activeBaseUrl}/?code=${connection.roomCode}` : '';
  const qrDataUrl = qr?.joinUrl === joinUrl ? qr.dataUrl : '';

  useEffect(() => {
    if (!visible || !joinUrl || isVerifyingPublic || !window.soilAPI) return;
    let cancelled = false;
    window.soilAPI.generateQrDataUrl(joinUrl).then((dataUrl) => {
      if (!cancelled) setQr({ joinUrl, dataUrl });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [visible, joinUrl, isVerifyingPublic]);

  if (!visible) return null;

  const copyUrl = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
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

        {/* HERO Full-Width QR Code (~70% of card area!) */}
        <button
          type="button"
          disabled={isPublic && connection.tunnelStatus === 'starting'}
          onClick={() => setExpandedQr(true)}
          className="relative group w-full aspect-square rounded-xl bg-white border border-outline-variant/50 p-2 flex items-center justify-center shadow-xs mb-2.5 cursor-pointer disabled:cursor-default"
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
            <>
              <img
                src={qrDataUrl}
                alt="QR Code"
                draggable={false}
                className="w-full h-full object-contain pointer-events-none"
              />
              <span className="absolute bottom-2 right-2 rounded-full bg-surface-lowest/90 border border-outline-variant/60 p-1.5 text-primary opacity-0 group-hover:opacity-100 shadow transition">
                <Maximize2 className="w-3.5 h-3.5" />
              </span>
            </>
          ) : (
            <span className="text-xs text-outline">產生中...</span>
          )}
        </button>

        {/* Compact Single-Line Room Code */}
        <div className="rounded-xl bg-surface-low border border-outline-variant/45 px-3 py-1.5 flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-medium text-on-surface-variant">課堂代碼</span>
          <span className="text-2xl font-bold font-mono tracking-[0.16em] text-primary leading-none">
            {connection.roomCode}
          </span>
        </div>

        {/* Ultra-Slim Bottom Utility Row: Network Toggle + Copy Link */}
        <div className="flex items-center justify-between gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => window.soilAPI?.setUrlMode(isPublic ? 'lan' : 'public')}
            className="inline-flex items-center gap-1 rounded-full bg-surface-container hover:bg-surface-high text-on-surface-variant px-2.5 py-1 font-medium transition whitespace-nowrap"
            title={
              isPublic
                ? '目前為行動網路 4G/5G 公開網址，點擊可切換為區域網路'
                : '目前為區域網路網址，點擊可切換回行動網路 4G/5G'
            }
          >
            <Wifi className="w-3 h-3 text-primary shrink-0" />
            <span>{isPublic ? '4G/5G' : '區域網路'}</span>
          </button>

          <div className="flex items-center gap-1">
            {isPublic && connection.tunnelStatus !== 'starting' && (
              <button
                type="button"
                onClick={() => window.soilAPI?.restartTunnel()}
                className="p-1.5 rounded-full bg-surface-low hover:bg-surface-container border border-outline-variant/50 text-on-surface-variant hover:text-primary transition"
                title="重新建立公開網址（換一個新連結）"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            )}
            {joinUrl && !(isPublic && connection.tunnelStatus === 'starting') && (
              <button
                type="button"
                onClick={copyUrl}
                className="inline-flex items-center gap-1 rounded-full bg-surface-low hover:bg-surface-container border border-outline-variant/50 px-2.5 py-1 text-on-surface-variant hover:text-primary transition whitespace-nowrap"
                title={`複製加入連結：${joinUrl}`}
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-primary shrink-0" />
                    <span className="text-primary font-semibold">已複製</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3 text-primary shrink-0" />
                    <span>複製連結</span>
                  </>
                )}
              </button>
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
            <div>
              <div className="text-xs text-on-surface-variant">手機掃碼或輸入課堂代碼加入</div>
              <div className="text-5xl font-bold font-mono tracking-[0.22em] text-primary mt-1">
                {connection.roomCode}
              </div>
              <div className="text-xs font-mono text-outline mt-1.5 truncate">{activeBaseUrl}</div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
