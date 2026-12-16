import React, { useState } from 'react';
import { Download, Loader2, Power, ShieldCheck, X } from 'lucide-react';
import { ExportSessionResult } from '../../shared/types';

interface EndClassModalProps {
  visible: boolean;
  courseName: string;
  participantCount: number;
  questionCount: number;
  danmakuCount: number;
  transcriptCount?: number;
  isRecordingVoice?: boolean;
  onCancel: () => void;
  onEndWithExport: (purgeAfterExport: boolean) => Promise<ExportSessionResult>;
  onEndOnly: () => Promise<void>;
  onHoverChange: (hovering: boolean) => void;
}

export const EndClassModal: React.FC<EndClassModalProps> = ({
  visible,
  courseName,
  participantCount,
  questionCount,
  danmakuCount,
  transcriptCount = 0,
  isRecordingVoice = false,
  onCancel,
  onEndWithExport,
  onEndOnly,
  onHoverChange,
}) => {
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!visible) return null;

  const hasVoiceNotes = transcriptCount > 0 || isRecordingVoice;

  const runExport = async (purge: boolean) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    setStatusText(
      hasVoiceNotes
        ? purge
          ? '正在整理最後一段逐字稿、匯出紀錄（.xlsx + .html + .md）並清理雲端暫存…'
          : '正在整理最後一段逐字稿並匯出紀錄（.xlsx + .html + .md）…'
        : purge
        ? '正在下載紀錄（.xlsx + .html）並清理雲端暫存…'
        : '正在下載紀錄（.xlsx + .html）…'
    );
    try {
      const res = await onEndWithExport(purge);
      if (!res.ok) {
        setErrorMsg(res.error || '匯出失敗，請重試。');
        setBusy(false);
        setStatusText('');
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '匯出失敗，請重試。');
      setBusy(false);
      setStatusText('');
    }
  };

  const runStopOnly = async () => {
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    setStatusText('正在結束課堂…');
    try {
      await onEndOnly();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '結束課堂失敗，請檢查網路。');
      setBusy(false);
      setStatusText('');
    }
  };

  return (
    <div
      data-overlay-interactive="true"
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#1b241e]/40 backdrop-blur-[2px] p-4"
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
    >
      <div className="w-full max-w-md rounded-3xl bg-surface-lowest text-on-surface border border-outline-variant/70 shadow-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-headline text-lg font-bold text-primary">結束課堂並保存互動紀錄？</h2>
            <p className="text-xs text-on-surface-variant mt-1">
              {courseName}・共 {participantCount} 人入班・{questionCount} 題・{danmakuCount} 則彈幕
              {transcriptCount > 0 ? `・${transcriptCount} 段逐字稿` : ''}
            </p>
          </div>
          {!busy && (
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 rounded-full hover:bg-surface-low text-outline hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="rounded-2xl bg-surface-low/80 border border-outline-variant/50 p-3.5 text-xs text-on-surface-variant space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-primary">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>安全雙檔存本機，資料庫永不爆量</span>
          </div>
          <p className="leading-relaxed">
            會於「<span className="font-mono">文件\SOIL-Class-紀錄\</span>」建立本堂資料夾，一次存出{' '}
            <strong>互動與成績明細.xlsx</strong>、<strong>課堂精華回顧.html</strong>（含內嵌截圖與手繪）
            {hasVoiceNotes ? (
              <>
                {' '}與 <strong>課堂逐字稿.md</strong>（完整教學歷程時間軸）
              </>
            ) : null}
            。確認寫檔成功後才會清除雲端暫存。
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#ffdad6] text-[#93000a] text-xs px-3.5 py-2.5">
            {errorMsg}
          </div>
        )}

        {busy ? (
          <div className="py-5 flex flex-col items-center gap-2 text-xs font-medium text-primary">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span>{statusText}</span>
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => runExport(true)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary hover:bg-primary-container text-white font-semibold py-3 text-sm transition"
            >
              <Download className="w-4 h-4" />
              <span>下課並下載紀錄，存檔後清除雲端（推薦）</span>
            </button>

            <button
              type="button"
              onClick={() => runExport(false)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-surface-low hover:bg-surface-container border border-outline-variant/70 text-on-surface font-medium py-2.5 text-xs transition"
            >
              <Download className="w-3.5 h-3.5 text-primary" />
              <span>下課並下載紀錄（暫時保留雲端資料）</span>
            </button>

            <button
              type="button"
              onClick={runStopOnly}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-full hover:bg-red-50 text-on-surface-variant hover:text-red-700 font-medium py-2 text-xs transition"
            >
              <Power className="w-3.5 h-3.5" />
              <span>直接下課（稍後再從主畫面補下載或清理）</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
