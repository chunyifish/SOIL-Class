import React, { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, Sparkles, X, XCircle } from 'lucide-react';
import { AppSettings, DEFAULT_GEMINI_MODEL, GeminiModelId } from '../shared/types';

interface AiSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: (settings: AppSettings) => void;
}

const MODELS: Array<{ id: GeminiModelId; label: string; desc: string }> = [
  {
    id: DEFAULT_GEMINI_MODEL,
    label: 'Gemini Helium（預設）',
    desc: '適合看圖出題與簡答歸納，採用低思考層級（low）',
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    desc: '沿用舊版預設模型，適合圖表判讀與出題',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    desc: '極速、超低成本，適合高頻率快速出題與大班即時歸納',
  },
];

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  visible,
  onClose,
  onSaved,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState<GeminiModelId>(DEFAULT_GEMINI_MODEL);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTestResult(null);
    window.soilAPI?.getSettings().then((s) => {
      setApiKey(s.geminiApiKey || '');
      setModel(s.geminiModel || DEFAULT_GEMINI_MODEL);
    });
  }, [visible]);

  if (!visible) return null;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await window.soilAPI?.testGeminiConnection(apiKey, model);
      if (res) setTestResult(res);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await window.soilAPI?.saveSettings({
        geminiApiKey: apiKey.trim(),
        geminiModel: model,
      });
      if (saved) onSaved(saved);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-surface-lowest border border-outline-variant/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-surface border-b border-outline-variant/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <h2 className="font-headline text-lg font-bold text-on-surface">
              Gemini AI 課堂助理設定
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
              Gemini API Key（僅儲存於本機電腦，不會上傳第三方伺服器）
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="貼上你的 Google AI Studio API Key（AIza...）"
                className="w-full rounded-xl bg-surface-low border border-outline-variant/70 focus:bg-surface-lowest focus:border-primary focus:outline-none pl-4 pr-11 py-2.5 text-sm font-mono text-on-surface"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                title={showKey ? '隱藏金鑰' : '顯示金鑰'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-outline mt-1.5">
              可至 Google AI Studio（<span className="font-mono">aistudio.google.com/apikey</span>）免費申請個人 API Key。
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-on-surface-variant">
              選擇多模態模型
            </label>
            {MODELS.map((m) => {
              const selected = model === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModel(m.id)}
                  className={`w-full text-left rounded-xl p-3.5 border transition ${
                    selected
                      ? 'border-primary bg-primary/[0.06]'
                      : 'border-outline-variant/60 bg-surface-low/50 hover:border-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-semibold ${selected ? 'text-primary' : 'text-on-surface'}`}>
                      {m.label}
                    </span>
                    <span className="font-mono text-[11px] text-outline">{m.id}</span>
                  </div>
                  <div className="text-xs text-on-surface-variant mt-0.5">{m.desc}</div>
                </button>
              );
            })}
          </div>

          {testResult && (
            <div
              className={`rounded-xl px-4 py-3 text-xs flex items-start gap-2 ${
                testResult.ok
                  ? 'bg-secondary-container/60 text-on-secondary-container'
                  : 'bg-[#ffdad6] text-[#93000a]'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-all">{testResult.message}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-surface border-t border-outline-variant/50 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={testing || !apiKey.trim()}
            onClick={handleTest}
            className="inline-flex items-center gap-1.5 rounded-full bg-surface-lowest hover:bg-surface-container border border-outline-variant/80 disabled:opacity-40 px-4 py-2 text-xs font-medium text-on-surface transition"
          >
            {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            測試連線
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container transition"
            >
              取消
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="rounded-full bg-primary hover:bg-primary-container text-white px-5 py-2 text-xs font-medium transition"
            >
              {saving ? '儲存中...' : '儲存設定'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
