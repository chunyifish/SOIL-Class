import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Cloud,
  GripVertical,
  ListChecks,
  Loader2,
  MapPin,
  MessageSquare,
  PenTool,
  Play,
  RefreshCw,
  Scissors,
  Settings,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  AiGeneratedQuestionDraft,
  AppSettings,
  Question,
  QuestionType,
} from '../../shared/types';
import { useDraggable } from '../../hooks/useDraggable';

interface AiQuestionModalProps {
  visible: boolean;
  screenshotUrl: string | null;
  onResnip: () => void;
  onClose: () => void;
  onLaunched: () => void;
  onHoverChange: (hovering: boolean) => void;
  onDragStateChange?: (dragging: boolean) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const TRUE_FALSE_LETTERS = ['O', 'X'];

interface TypeChoice {
  key: string;
  type: QuestionType;
  allowMultiple?: boolean;
  isTrueFalse?: boolean;
  label: string;
  desc: string;
  icon: React.ReactNode;
}

const TYPE_CHOICES: TypeChoice[] = [
  {
    key: 'true-false',
    type: 'mcq',
    allowMultiple: false,
    isTrueFalse: true,
    label: '是非題',
    desc: '固定 O / X 兩選項判斷對錯',
    icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'mcq-single',
    type: 'mcq',
    allowMultiple: false,
    label: '單選題',
    desc: 'AI 辨識原題選項或看圖出題',
    icon: <ListChecks className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'mcq-multi',
    type: 'mcq',
    allowMultiple: true,
    label: '多選題',
    desc: '允許多個答案選項',
    icon: <CheckSquare className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'pin',
    type: 'pin',
    label: '圖上點選',
    desc: '全班點擊位置疊回原圖',
    icon: <MapPin className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'drawing',
    type: 'drawing',
    label: '截圖手繪',
    desc: '直接在截圖上圈選或標註',
    icon: <PenTool className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'wordcloud',
    type: 'wordcloud',
    label: '文字雲',
    desc: '收集全班關鍵字即時放大',
    icon: <Cloud className="w-3.5 h-3.5 shrink-0" />,
  },
  {
    key: 'short_answer',
    type: 'short_answer',
    label: '簡答題',
    desc: '文字卡片牆＋AI 歸納觀點',
    icon: <MessageSquare className="w-3.5 h-3.5 shrink-0" />,
  },
];

export const AiQuestionModal: React.FC<AiQuestionModalProps> = ({
  visible,
  screenshotUrl,
  onResnip,
  onClose,
  onLaunched,
  onHoverChange,
  onDragStateChange,
}) => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<TypeChoice | null>(null);
  const [useAi, setUseAi] = useState(true);
  const [showHintInput, setShowHintInput] = useState(false);
  const [customHint, setCustomHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [draft, setDraft] = useState<AiGeneratedQuestionDraft | null>(null);
  const [editedQuestion, setEditedQuestion] = useState<Question | null>(null);

  const { dragHandleProps, transformStyle, isDragging, resetPosition } = useDraggable(
    visible,
    onDragStateChange
  );

  const hasDraft = Boolean(editedQuestion);
  useEffect(() => {
    resetPosition();
  }, [hasDraft, resetPosition]);

  useEffect(() => {
    if (visible) {
      window.soilAPI?.getSettings().then((s) => {
        setSettings(s);
        setUseAi(Boolean(s.geminiApiKey));
      });
    } else {
      setSelectedChoice(null);
      setShowHintInput(false);
      setCustomHint('');
      setLoading(false);
      setErrorMsg('');
      setDraft(null);
      setEditedQuestion(null);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  if (!visible || !screenshotUrl) return null;

  const hasApiKey = Boolean(settings?.geminiApiKey);
  const autoSend = Boolean(settings?.autoSendAfterAi);

  const launchNow = async (question: Question) => {
    await window.soilAPI?.launchDirectQuestion(
      question,
      question.captureScreen || question.type === 'drawing' || question.type === 'pin'
        ? screenshotUrl
        : undefined
    );
    onLaunched();
    onClose();
  };

  /** 免 AI 直接發送（看截圖作答：純 A–D／圖上點選／截圖手繪／文字雲／簡答） */
  const handleDirectWithoutAi = async (choice: TypeChoice) => {
    const id = `q-${Date.now().toString(36)}`;
    let q: Question;
    if (choice.type === 'mcq' && choice.isTrueFalse) {
      q = {
        id,
        type: 'mcq',
        title: '請看上方截圖判斷是或否',
        options: ['是（正確）', '否（錯誤）'],
        isTrueFalse: true,
        allowMultiple: false,
        correctIndices: [],
        captureScreen: true,
        durationSeconds: 30,
      };
    } else if (choice.type === 'mcq') {
      q = {
        id,
        type: 'mcq',
        title: '請看上方截圖選出你的答案',
        options: ['A', 'B', 'C', 'D'],
        allowMultiple: Boolean(choice.allowMultiple),
        correctIndices: [],
        captureScreen: true,
        durationSeconds: 45,
      };
    } else if (choice.type === 'pin') {
      q = {
        id,
        type: 'pin',
        title: '請在圖片上點出你的答案位置',
        captureScreen: true,
        durationSeconds: 60,
      };
    } else if (choice.type === 'drawing') {
      q = {
        id,
        type: 'drawing',
        title: '請在圖片上圈選或手繪標註重點',
        captureScreen: true,
        durationSeconds: 90,
      };
    } else if (choice.type === 'wordcloud') {
      q = {
        id,
        type: 'wordcloud',
        title: '請針對畫面輸入 1–2 個關鍵字',
        captureScreen: true,
        durationSeconds: 60,
      };
    } else {
      q = {
        id,
        type: 'short_answer',
        title: '請針對畫面寫下你的回答或想法',
        captureScreen: true,
        durationSeconds: 90,
      };
    }
    await launchNow(q);
  };

  /** 點選題型：依目前模式走 Gemini AI 辨識出題，或直接免 AI 發送 */
  const handlePickType = async (choice: TypeChoice) => {
    setSelectedChoice(choice);
    setErrorMsg('');

    if (!useAi) {
      await handleDirectWithoutAi(choice);
      return;
    }

    if (!hasApiKey) {
      if (choice.type === 'pin' || choice.type === 'drawing') {
        await handleDirectWithoutAi(choice);
        return;
      }
      setErrorMsg('尚未設定 Gemini API Key，可先切換「免 AI 直發」，或點右側設定金鑰。');
      return;
    }

    setLoading(true);
    try {
      const res = await window.soilAPI?.generateAiQuestionFromImage({
        imageDataUrl: screenshotUrl,
        targetType: choice.type,
        allowMultiple: choice.allowMultiple,
        isTrueFalse: choice.isTrueFalse,
        customHint: customHint.trim() || undefined,
      });
      if (res) {
        if (autoSend) {
          await launchNow(res.question);
          return;
        }
        setDraft(res);
        setEditedQuestion(res.question);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setErrorMsg(raw.replace(/^Error invoking remote method '[^']+':\s*/i, ''));
    } finally {
      setLoading(false);
    }
  };

  /* 狀態三：右下角精簡審題小卡（無遮罩，不擋中央投影片，可自由拖曳） */
  if (!loading && editedQuestion) {
    return (
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className={`pointer-events-auto fixed bottom-20 right-5 z-40 w-[410px] max-w-[92vw] max-h-[72vh] flex flex-col rounded-2xl bg-surface-lowest/98 text-on-surface border border-outline-variant/80 shadow-2xl backdrop-blur-xl overflow-hidden ${
          isDragging ? 'ring-2 ring-primary/40' : ''
        }`}
      >
        {/* Header — Drag Handle */}
        <div
          {...dragHandleProps}
          className="px-4 py-3 bg-surface border-b border-outline-variant/50 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
          title="按住標題列可自由拖曳移動"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />
            <img
              src={screenshotUrl}
              alt="已擷取畫面"
              draggable={false}
              className="w-10 h-7 rounded object-cover bg-white border border-outline-variant/60 shrink-0 pointer-events-none"
            />
            <div className="min-w-0">
              <h2 className="font-headline text-sm font-bold text-on-surface truncate">
                確認題目並送出互動
              </h2>
              <p className="text-[11px] text-on-surface-variant truncate">
                {draft?.detectedFromSlide ? 'Gemini 已辨識原題，確認即可送出' : 'Gemini 已看圖擬題，可微調後送出'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onResnip}
              className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
              title="重新框選截圖"
            >
              <Scissors className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-surface-container text-on-surface-variant"
              title="取消 (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          <div>
            <label className="block text-[11px] font-medium text-on-surface-variant mb-1">
              題目標題（可直接修改）
            </label>
            <textarea
              rows={2}
              value={editedQuestion.title}
              onChange={(e) => setEditedQuestion({ ...editedQuestion, title: e.target.value })}
              className="w-full rounded-xl bg-surface-low/70 border border-outline-variant/70 focus:bg-surface-lowest focus:border-primary focus:outline-none px-3 py-2 text-sm font-medium text-on-surface resize-none"
            />
          </div>

          {editedQuestion.type === 'mcq' && editedQuestion.options && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
                <span>
                  {editedQuestion.isTrueFalse
                    ? '是非題選項與正解（點右側可切換）'
                    : '選項與正解（點右側可切換）'}
                </span>
                {!editedQuestion.isTrueFalse && (
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editedQuestion.allowMultiple)}
                      onChange={(e) =>
                        setEditedQuestion({ ...editedQuestion, allowMultiple: e.target.checked })
                      }
                      className="accent-primary"
                    />
                    允許多選
                  </label>
                )}
              </div>
              {editedQuestion.options.map((opt, idx) => {
                const isCorrect = Boolean(editedQuestion.correctIndices?.includes(idx));
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                      isCorrect
                        ? 'border-primary bg-primary/[0.06]'
                        : 'border-outline-variant/60 bg-surface-low/50'
                    }`}
                  >
                    <span className="font-label text-xs font-bold text-primary w-4">
                      {editedQuestion.isTrueFalse
                        ? TRUE_FALSE_LETTERS[idx] || idx + 1
                        : OPTION_LETTERS[idx]}
                    </span>
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const next = [...(editedQuestion.options || [])];
                        next[idx] = e.target.value;
                        setEditedQuestion({ ...editedQuestion, options: next });
                      }}
                      className="flex-1 bg-transparent border-0 text-xs text-on-surface focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cur = editedQuestion.correctIndices || [];
                        const nextCorrect = isCorrect
                          ? cur.filter((i) => i !== idx)
                          : editedQuestion.allowMultiple
                          ? [...cur, idx]
                          : [idx];
                        setEditedQuestion({ ...editedQuestion, correctIndices: nextCorrect });
                      }}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium shrink-0 ${
                        isCorrect
                          ? 'bg-primary text-white'
                          : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      正解
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {draft?.explanation && (
            <div className="rounded-xl bg-secondary-container/40 border border-secondary/20 px-3 py-2 text-[11px] text-on-surface leading-relaxed">
              <span className="font-semibold text-primary">老師講解參考：</span>
              {draft.explanation}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-surface border-t border-outline-variant/50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setEditedQuestion(null);
              }}
              className="rounded-full px-2.5 py-1.5 text-xs font-medium text-on-surface-variant hover:bg-surface-container transition"
            >
              ← 重選
            </button>
            {selectedChoice && (
              <button
                type="button"
                onClick={() => handlePickType(selectedChoice)}
                className="inline-flex items-center gap-1 rounded-full bg-surface-container hover:bg-surface-high text-on-surface-variant px-2.5 py-1.5 text-xs font-medium transition"
                title="請 Gemini 重新出一題"
              >
                <RefreshCw className="w-3 h-3" />
                重出
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => launchNow(editedQuestion)}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary hover:bg-primary-container text-white px-4 py-1.5 text-xs font-semibold transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            馬上送出互動
          </button>
        </div>
      </div>
    );
  }

  /* 狀態一 & 二：無遮罩底部「單行橫向選題膠囊列」（全程 100% 不遮住中央投影片！） */
  return (
    <div className="fixed bottom-20 inset-x-0 z-40 flex flex-col items-center gap-2 px-4 pointer-events-none">
      <div
        data-overlay-interactive="true"
        data-draggable-root="true"
        style={transformStyle}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
        className="pointer-events-auto flex flex-col items-center gap-2 max-w-full"
      >
        {/* 錯誤提示小條（非阻擋） */}
        {errorMsg && !loading && (
          <div className="max-w-xl rounded-2xl bg-[#ffdad6]/95 border border-[#ba1a1a]/25 px-4 py-2.5 shadow-xl backdrop-blur-xl flex flex-wrap items-center justify-between gap-2 text-xs text-[#93000a]">
            <span className="font-medium break-words flex-1 min-w-[200px]">{errorMsg}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {selectedChoice && (
                <button
                  type="button"
                  onClick={() => handleDirectWithoutAi(selectedChoice)}
                  className="rounded-full bg-primary text-white px-3 py-1 text-[11px] font-medium whitespace-nowrap"
                >
                  免 AI 直接發送{selectedChoice.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.soilAPI?.openDashboard()}
                className="inline-flex items-center gap-1 rounded-full bg-surface-lowest border border-outline-variant px-2.5 py-1 text-[11px] font-medium text-on-surface whitespace-nowrap"
              >
                <Settings className="w-3 h-3" />
                設定金鑰
              </button>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="p-1 rounded-full hover:bg-black/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* 選填補充指令與自動送出微調列（僅點展開鈕才顯示） */}
        {showHintInput && !loading && (
          <div className="flex items-center gap-3 rounded-full bg-surface-lowest/96 border border-outline-variant/70 px-4 py-1.5 shadow-xl backdrop-blur-xl whitespace-nowrap">
            <input
              type="text"
              value={customHint}
              onChange={(e) => setCustomHint(e.target.value)}
              placeholder="選填補充指令（例如：考圖表趨勢、出給大學生）"
              className="w-64 sm:w-72 bg-transparent text-xs text-on-surface focus:outline-none"
            />
            <div className="w-px h-3.5 bg-outline-variant/60 shrink-0" />
            <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={autoSend}
                onChange={async (e) => {
                  const next = await window.soilAPI?.saveSettings({
                    autoSendAfterAi: e.target.checked,
                  });
                  if (next) setSettings(next);
                }}
                className="accent-primary"
              />
              AI 完成直接送出（免預覽）
            </label>
          </div>
        )}

        {/* AI 處理中精簡狀態膠囊 */}
        {loading ? (
          <div
            {...dragHandleProps}
            className="flex items-center gap-2.5 whitespace-nowrap rounded-full bg-surface-lowest/96 text-on-surface border border-primary/35 pl-3 pr-2.5 py-2 shadow-2xl backdrop-blur-xl cursor-grab active:cursor-grabbing select-none"
          >
            <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
            <span className="text-xs font-semibold text-primary">
              Gemini 正在閱讀截圖並整理「{selectedChoice?.label}」...
            </span>
            <span className="text-[11px] text-outline">
              {autoSend ? '完成後將直接送出' : '完成後於右下角預覽'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
              title="取消"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          /* 主單行橫向選題膠囊列 */
          <div
            {...dragHandleProps}
            className={`flex items-center gap-1 whitespace-nowrap rounded-full bg-surface-lowest/97 text-on-surface border border-primary/35 pl-2.5 pr-2.5 py-1.5 shadow-2xl backdrop-blur-xl select-none ${
              isDragging ? 'ring-2 ring-primary/40 cursor-grabbing' : 'cursor-grab'
            }`}
            title="按住空白處可自由拖曳選題列"
          >
            <GripVertical className="w-3.5 h-3.5 text-outline shrink-0" />

            {/* 截圖小縮圖（點一下可重新框選） */}
            <button
              type="button"
              onClick={onResnip}
              className="relative group w-11 h-7 rounded-lg overflow-hidden border border-outline-variant/70 bg-white shrink-0 mr-1"
              title="已擷取畫面（點擊可重新框選截圖）"
            >
              <img
                src={screenshotUrl}
                alt="已擷取畫面"
                draggable={false}
                className="w-full h-full object-cover pointer-events-none"
              />
              <span className="absolute inset-0 bg-on-surface/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition">
                <Scissors className="w-3 h-3" />
              </span>
            </button>

            {/* 六大互動題型單行按鈕 */}
            {TYPE_CHOICES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => handlePickType(c)}
                className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full bg-surface-low hover:bg-primary hover:text-white text-on-surface border border-outline-variant/60 hover:border-primary px-2.5 py-1.5 text-xs font-semibold transition"
                title={`${useAi ? '使用 AI 協助建立' : '免 AI 直接發送'}${c.label}：${c.desc}`}
              >
                {c.icon}
                <span>{c.label}</span>
              </button>
            ))}

            <div className="w-px h-4 bg-outline-variant/60 mx-1 shrink-0" />

            {/* AI 出題 / 免 AI 直發 快速切換 */}
            <button
              type="button"
              onClick={() => setUseAi((v) => !v)}
              className={`inline-flex items-center gap-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition ${
                useAi
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-container text-on-surface-variant'
              }`}
              title={
                useAi
                  ? '目前為「AI 辨識／出題」模式；點擊可切換為「免 AI 直接發送截圖」'
                  : '目前為「免 AI 直接發送截圖」模式；點擊可切換回「AI 辨識／出題」'
              }
            >
              {useAi ? (
                <>
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>AI 協助</span>
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3 shrink-0" />
                  <span>直接發送</span>
                </>
              )}
            </button>

            {/* 展開補充指令／自動送出微調 */}
            <button
              type="button"
              onClick={() => setShowHintInput((v) => !v)}
              className={`p-1.5 shrink-0 rounded-full transition ${
                showHintInput || customHint
                  ? 'bg-primary/12 text-primary'
                  : 'hover:bg-surface-container text-on-surface-variant'
              }`}
              title="補充 AI 指令／切換自動送出"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 shrink-0 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
              title="關閉選題列 (Esc)"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
