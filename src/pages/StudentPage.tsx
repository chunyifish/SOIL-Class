import React, { useEffect, useRef, useState } from 'react';
import { CloudStudent } from '../cloudStudent';
import {
  CheckCircle2,
  Clock,
  MapPin,
  WifiOff,
  X,
  ZoomIn,
} from 'lucide-react';
import { StudentViewState, WORDCLOUD_MAX_SUBMISSIONS } from '../shared/types';
import { StudentDrawingPad } from '../components/student/StudentDrawingPad';
import { BrandLogo } from '../components/BrandLogo';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const TRUE_FALSE_LETTERS = ['O', 'X'];
const QR_ROOM_CODE = new URLSearchParams(window.location.search).get('code');
const JOIN_TIMEOUT_MS = 8000;
const DRAWING_TIMEOUT_MS = 12000;

interface JoinResult {
  ok: boolean;
  error?: string;
  studentId?: string;
  state?: StudentViewState;
}

export const StudentPage: React.FC<{cloud:{api:string;room:string}}> = ({cloud}) => {
  const socketRef = useRef<CloudStudent | null>(null);
  const [roomCode, setRoomCode] = useState(() => QR_ROOM_CODE || sessionStorage.getItem('soil_room_code') || '');
  const [joinToken] = useState(() => Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16).padStart(8, '0')).join(''));
  const [name, setName] = useState(() => localStorage.getItem('soil_student_name') || '');
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [state, setState] = useState<StudentViewState | null>(null);
  const joinedRef = useRef(false);
  joinedRef.current = joined;

  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [textInput, setTextInput] = useState('');
  const [sentTexts, setSentTexts] = useState<string[]>([]);
  const [pinPos, setPinPos] = useState<{ x: number; y: number } | null>(null);
  const [toast, setToast] = useState('');
  const [zoomScreenshot, setZoomScreenshot] = useState(false);
  const activeQKeyRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2200);
  };

  useEffect(() => {
    const socket = new CloudStudent(cloud.api,cloud.room);
    socketRef.current = socket;

    const markClassEnded = () => {
      setReconnecting(false);
      setSessionEnded(true);
      setJoined(false);
      sessionStorage.removeItem('soil_room_code');
    };

    socket.on('connect', () => {
      setSocketConnected(true);
      setReconnecting(false);
      setSessionEnded(false);
      setErrorMsg('');
      const savedId = localStorage.getItem('soil_student_id');
      const savedName = localStorage.getItem('soil_student_name');
      const savedCode = sessionStorage.getItem('soil_room_code');
      if (savedName && savedCode) {
        if (QR_ROOM_CODE && QR_ROOM_CODE !== savedCode && !joinedRef.current) {
          sessionStorage.removeItem('soil_room_code');
          return;
        }
        setJoining(true);
        socket.timeout(JOIN_TIMEOUT_MS).emit(
          'student:join',
          { name: savedName, roomCode: savedCode, studentId: savedId || undefined, joinToken },
          (err: Error | null, res?: JoinResult) => {
            setJoining(false);
            if (err) {
              setSocketConnected(socket.connected && !joinedRef.current);
              setErrorMsg('重新加入逾時，請再試一次。');
            } else if (res?.ok && res.state) {
              if (res.studentId) localStorage.setItem('soil_student_id', res.studentId);
              const qKey = res.state.activeQuestion
                ? `${res.state.activeQuestion.question.id}#${res.state.activeQuestion.roundNumber}`
                : null;
              activeQKeyRef.current = qKey;
              setSentTexts(res.state.mySubmittedTexts || []);
              setJoined(true);
              setState(res.state);
            } else {
              sessionStorage.removeItem('soil_room_code');
              setJoined(false);
              setErrorMsg(res?.error || '無法重新加入，請確認目前的課堂代碼。');
            }
          }
        );
      }
    });

    socket.on('disconnect', (reason) => {
      setSocketConnected(false);
      if (reason === 'io server disconnect') {
        markClassEnded();
        return;
      }
      if (joinedRef.current) {
        setReconnecting(true);
      }
    });

    socket.on('connect_error', () => {
      setErrorMsg('暫時連不上課堂，請確認網路或重掃目前的 QR Code。');
    });

    socket.io.on('reconnect_failed', () => {
      setReconnecting(false);
      setErrorMsg('無法連上課堂，請重新連線或重掃目前的 QR Code。');
    });

    socket.on('session:state', (nextState: StudentViewState) => {
      setSocketConnected(true);
      setReconnecting(false);
      setErrorMsg('');
      const nextQKey = nextState.activeQuestion
        ? `${nextState.activeQuestion.question.id}#${nextState.activeQuestion.roundNumber}`
        : null;
      const isNewRound = nextQKey !== activeQKeyRef.current;
      if (isNewRound) {
        activeQKeyRef.current = nextQKey;
        setSelectedIndices([]);
        setTextInput('');
        setSentTexts(nextState.mySubmittedTexts || []);
        setPinPos(null);
        setZoomScreenshot(false);
      } else if (nextState.mySubmittedTexts) {
        setSentTexts(nextState.mySubmittedTexts);
      }
      setState((prev) => ({
        ...nextState,
        mySubmitted:
          nextState.mySubmitted !== undefined
            ? nextState.mySubmitted
            : isNewRound
            ? false
            : prev?.mySubmitted ?? false,
      }));
    });

    socket.on('session:count', (payload: { participantCount?: number }) => {
      if (typeof payload?.participantCount !== 'number') return;
      setState((prev) =>
        prev ? { ...prev, participantCount: payload.participantCount! } : prev
      );
    });

    socket.on('session:ended', () => {
      markClassEnded();
    });

    return () => {
      socket.disconnect();
    };
  }, [joinToken,cloud?.api,cloud?.room]);

  const reconnect = () => {
    setErrorMsg('');
    setReconnecting(true);
    socketRef.current?.disconnect().connect();
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!socketRef.current?.connected || !socketConnected) {
      setErrorMsg('尚未連上課堂伺服器，請稍候再試');
      return;
    }

    setJoining(true);
    const savedId = localStorage.getItem('soil_student_id') || undefined;
    socketRef.current.timeout(JOIN_TIMEOUT_MS).emit(
      'student:join',
      { name: name.trim(), roomCode: roomCode.trim(), studentId: savedId, joinToken },
      (err: Error | null, res?: JoinResult) => {
        setJoining(false);
        if (err) {
          setErrorMsg('加入課堂逾時，請再試一次。');
          return;
        }
        if (!res?.ok || !res.state) {
          setErrorMsg(res?.error || '加入失敗，請確認課堂代碼');
          return;
        }
        if (res.studentId) localStorage.setItem('soil_student_id', res.studentId);
        localStorage.setItem('soil_student_name', name.trim());
        sessionStorage.setItem('soil_room_code', roomCode.trim());
        activeQKeyRef.current = res.state.activeQuestion
          ? `${res.state.activeQuestion.question.id}#${res.state.activeQuestion.roundNumber}`
          : null;
        setSentTexts(res.state.mySubmittedTexts || []);
        setJoined(true);
        setState(res.state);
      }
    );
  };

  const toggleOption = (idx: number, allowMultiple?: boolean) => {
    if (allowMultiple) {
      setSelectedIndices((prev) =>
        prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
      );
    } else {
      setSelectedIndices([idx]);
    }
  };

  const submitMcq = () => {
    if (!socketRef.current || selectedIndices.length === 0) return;
    socketRef.current.emit(
      'student:submit_mcq',
      { selectedIndices },
      (res: { ok: boolean; error?: string }) => {
        if (res?.ok) {
          setState((prev) => (prev ? { ...prev, mySubmitted: true } : prev));
          showToast('已送出答案');
        } else {
          showToast(res?.error || '送出失敗');
        }
      }
    );
  };

  const submitText = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = textInput.trim();
    if (!socketRef.current || !cleaned) return;
    const isWordCloud = state?.activeQuestion?.question.type === 'wordcloud';
    if (isWordCloud) {
      if (sentTexts.some((t) => t.trim().toLowerCase() === cleaned.toLowerCase())) {
        showToast('你已送過這個關鍵字，請輸入其他詞彙');
        return;
      }
      if (sentTexts.length >= WORDCLOUD_MAX_SUBMISSIONS) {
        showToast(`本題文字雲最多可送出 ${WORDCLOUD_MAX_SUBMISSIONS} 個關鍵字`);
        return;
      }
    }
    socketRef.current.emit(
      'student:submit_text',
      { text: cleaned },
      (res: { ok: boolean; error?: string; submittedTexts?: string[] }) => {
        if (res?.submittedTexts) {
          setSentTexts(res.submittedTexts);
        }
        if (res?.ok) {
          setState((prev) => (prev ? { ...prev, mySubmitted: true } : prev));
          if (!res.submittedTexts) {
            setSentTexts((prev) => [cleaned, ...prev]);
          }
          setTextInput('');
          showToast('已送出回答');
        } else {
          showToast(res?.error || '送出失敗');
        }
      }
    );
  };

  const submitPin = () => {
    if (!socketRef.current || !pinPos) return;
    socketRef.current.emit(
      'student:submit_pin',
      { x: pinPos.x, y: pinPos.y },
      (res: { ok: boolean; error?: string }) => {
        if (res?.ok) {
          setState((prev) => (prev ? { ...prev, mySubmitted: true } : prev));
          showToast('已送出標點位置');
        } else {
          showToast(res?.error || '送出失敗');
        }
      }
    );
  };

  const submitDrawing = async (ink: ArrayBuffer): Promise<string | undefined> => {
    const socket = socketRef.current;
    const active = state?.activeQuestion;
    if (!active) return '本題已結束。';
    if (!socket?.connected || !socketConnected || joining) return '尚未連回課堂，筆跡已保留。';
    const { question, roundNumber } = active;
    try {
      const res: { ok: boolean; error?: string } = await socket.timeout(DRAWING_TIMEOUT_MS).emitWithAck(
        'student:submit_drawing',
        { ink, questionId: question.id, roundNumber }
      );
      if (!res?.ok) return res?.error || '傳送失敗，筆跡已保留。';
      if (activeQKeyRef.current === `${question.id}#${roundNumber}`) {
        setState((prev) => (prev ? { ...prev, mySubmitted: true } : prev));
        showToast('作品已成功傳給老師');
      }
    } catch {
      return '收件確認逾時，筆跡已保留，可以再送一次。';
    }
  };

  if (sessionEnded) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-2xl bg-surface-lowest border border-outline-variant/60 p-8 text-center space-y-4 shadow-xs">
          <div className="flex justify-center">
            <BrandLogo size="md" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container text-on-secondary-container px-3.5 py-1 text-xs font-semibold">
            下課囉！
          </div>
          <h1 className="font-headline text-2xl font-bold text-primary">本堂課已結束</h1>
          <p className="text-sm text-on-surface-variant leading-relaxed">
            感謝你的參與！老師已關閉本次互動課堂，可以直接關閉此網頁。
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full rounded-full bg-surface-container hover:bg-surface-high py-3 text-sm font-medium text-on-surface transition"
          >
            重新整理
          </button>
        </div>
      </div>
    );
  }

  if (!joined || !state) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-5">
        <form
          onSubmit={handleJoin}
          className="max-w-sm w-full rounded-2xl bg-surface-lowest border border-outline-variant/70 p-7 space-y-5 shadow-xs"
        >
          <div className="text-center space-y-2">
            <div className="flex justify-center mb-2">
              <BrandLogo size="lg" showClassLabel={false} />
            </div>
            <h1 className="font-headline text-2xl font-bold text-primary">SOIL Class</h1>
            <p className="text-xs text-on-surface-variant">免安裝 App，輸入代碼與姓名即可加入課堂</p>
          </div>

          {!socketConnected && (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-tertiary-fixed/70 text-on-tertiary-fixed text-xs py-2 px-3">
              <WifiOff className="w-4 h-4" />
              <span>{errorMsg ? '尚未連上課堂' : '正在連線至老師電腦…'}</span>
              {errorMsg && (
                <button type="button" onClick={reconnect} className="ml-auto font-semibold underline">
                  重新連線
                </button>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">
              4 位數課堂代碼
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              placeholder="4821"
              className="w-full rounded-xl bg-surface-low border border-outline-variant/70 focus:bg-surface-lowest focus:border-primary focus:outline-none px-4 py-3 text-center text-2xl font-mono tracking-[0.25em] text-on-surface"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1.5">
              你的姓名或暱稱
            </label>
            <input
              type="text"
              maxLength={24}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="請輸入姓名"
              className="w-full rounded-xl bg-surface-low border border-outline-variant/70 focus:bg-surface-lowest focus:border-primary focus:outline-none px-4 py-3 text-base text-on-surface"
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#ffdad6] text-[#93000a] text-xs px-3.5 py-2.5">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={joining || !socketConnected}
            className="w-full rounded-full bg-primary hover:bg-primary-container disabled:opacity-45 text-white font-medium py-3.5 text-base tracking-wide transition active:scale-[0.98]"
          >
            {joining ? '加入中...' : '進入課堂'}
          </button>
        </form>
      </div>
    );
  }

  const aq = state.activeQuestion;
  const isClosed = aq?.status === 'closed';

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col selection:bg-primary-fixed selection:text-primary">
      {/* Stitch Sticky Minimal Top Bar */}
      <header className="sticky top-0 w-full z-40 bg-surface/95 backdrop-blur-md border-b border-outline-variant/40">
        <div className="flex justify-between items-center w-full max-w-md mx-auto px-4 py-3 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="./soil-logo.jpg"
              alt="SOIL"
              className="h-5 w-auto object-contain mix-blend-multiply shrink-0"
            />
            <h1 className="font-headline text-sm font-bold tracking-tight text-primary truncate">
              {state.courseName}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-surface-container text-on-surface border border-outline-variant/60">
              {name}
            </span>
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-surface-low text-on-surface-variant text-xs font-label font-medium">
              <span
                className={`w-2 h-2 rounded-full ${
                  socketConnected ? 'bg-secondary' : 'bg-outline'
                }`}
              />
              <span>{state.participantCount}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Single-Column Content matching Stitch student.png */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 pt-4 pb-8 flex flex-col gap-5">
        {!socketConnected && (
          <div className="flex items-center justify-center gap-2 rounded-xl bg-tertiary-fixed/80 text-on-tertiary-fixed text-xs font-medium py-2.5 px-3.5">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{errorMsg || (reconnecting ? '與課堂連線中斷，正在重新連線…' : '已與課堂斷線')}</span>
            {errorMsg && (
              <button type="button" onClick={reconnect} className="ml-auto font-semibold underline">
                重新連線
              </button>
            )}
          </div>
        )}

        {!aq ? (
          <div className="my-auto rounded-2xl bg-surface-lowest border border-outline-variant/60 p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
              {socketConnected ? <Clock className="w-6 h-6" /> : <WifiOff className="w-6 h-6 text-tertiary" />}
            </div>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              {socketConnected ? '已成功連線' : '連線中斷中...'}
            </h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {socketConnected
                ? '請專心看簡報，老師送出互動題目時畫面會自動跳出。'
                : '正在嘗試重新連線，若老師已結束課程將自動切換為下課畫面。'}
            </p>
          </div>
        ) : (
          <>
            {/* Active Question Card */}
            <section className="bg-surface-lowest rounded-xl border border-outline-variant/60 p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-surface-container text-on-surface-variant">
                  {aq.question.type === 'mcq'
                    ? aq.question.isTrueFalse
                      ? '是非'
                      : aq.question.allowMultiple
                      ? '多選'
                      : '單選'
                    : aq.question.type === 'wordcloud'
                    ? '文字雲'
                    : aq.question.type === 'short_answer'
                    ? '簡答'
                    : aq.question.type === 'pin'
                    ? '點圖'
                    : '手繪'}
                  {aq.roundNumber > 1 ? `・第 ${aq.roundNumber} 輪` : ''}
                </span>

                {isClosed ? (
                  <span className="text-xs font-medium text-outline">已停止作答</span>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" />
                    </span>
                    <span>{state.mySubmitted ? '已作答・開放中' : '開放作答中'}</span>
                  </div>
                )}
              </div>

              <h2 className="font-headline text-lg font-bold leading-snug text-on-surface">
                {aq.question.title}
              </h2>

              {aq.screenshotDataUrl && aq.question.type !== 'drawing' && aq.question.type !== 'pin' && (
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoomScreenshot(true)}
                    className="group relative w-full aspect-video rounded-lg overflow-hidden border border-outline-variant/70 bg-surface-low focus:outline-none transition-transform active:scale-[0.99]"
                  >
                    <img
                      src={aq.screenshotDataUrl}
                      alt="簡報畫面"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute bottom-2 right-2 bg-surface/90 backdrop-blur-xs text-on-surface-variant rounded-full p-1.5 border border-outline-variant/50">
                      <ZoomIn className="w-4 h-4" />
                    </div>
                  </button>
                  <p className="text-xs text-on-surface-variant text-center">
                    點擊簡報圖片可放大檢視
                  </p>
                </div>
              )}
            </section>

            {/* MCQ — Stitch Thumb-Friendly Option Stack */}
            {aq.question.type === 'mcq' && (
              <>
                <section aria-label="作答選項" className="flex flex-col gap-2.5">
                  {(aq.question.options || ['A', 'B', 'C', 'D']).map((opt, idx) => {
                    const selected = selectedIndices.includes(idx);
                    const isCorrect =
                      aq.showCorrectAnswer && Boolean(aq.question.correctIndices?.includes(idx));

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isClosed}
                        onClick={() => toggleOption(idx, aq.question.allowMultiple)}
                        className={`w-full text-left flex items-center gap-3.5 px-4 py-3.5 rounded-xl transition-all active:scale-[0.98] ${
                          isCorrect
                            ? 'border-2 border-primary bg-primary-fixed/40'
                            : selected
                            ? 'border-2 border-primary bg-primary-fixed/25'
                            : 'border border-outline-variant/70 bg-surface-lowest hover:bg-surface-low'
                        }`}
                      >
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-label font-semibold shrink-0 transition-colors ${
                            selected || isCorrect
                              ? 'bg-primary text-white'
                              : 'bg-surface-container text-on-surface-variant'
                          }`}
                        >
                          {aq.question.isTrueFalse
                            ? TRUE_FALSE_LETTERS[idx] || idx + 1
                            : OPTION_LETTERS[idx] || idx + 1}
                        </span>
                        <span
                          className={`text-base flex-1 ${
                            selected || isCorrect
                              ? 'font-semibold text-primary'
                              : 'font-medium text-on-surface'
                          }`}
                        >
                          {opt}
                        </span>
                        {isCorrect && <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />}
                      </button>
                    );
                  })}
                </section>

                <section className="mt-auto pt-2 flex flex-col items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isClosed || selectedIndices.length === 0}
                    onClick={submitMcq}
                    className="w-full py-3.5 px-6 rounded-full bg-primary hover:bg-primary-container disabled:opacity-40 text-white font-medium text-base tracking-wide active:scale-[0.98] transition-all"
                  >
                    {state.mySubmitted ? '更新答案' : '送出答案'}
                  </button>
                  <p className="text-xs text-on-surface-variant text-center">
                    老師結束作答前皆可隨時修改答案
                  </p>
                </section>
              </>
            )}

            {/* Word Cloud / Short Answer */}
            {(aq.question.type === 'wordcloud' || aq.question.type === 'short_answer') && (() => {
              const isWordCloud = aq.question.type === 'wordcloud';
              const reachedWordCloudLimit =
                isWordCloud && sentTexts.length >= WORDCLOUD_MAX_SUBMISSIONS;
              const remainingWordCloud = Math.max(0, WORDCLOUD_MAX_SUBMISSIONS - sentTexts.length);

              return (
                <form onSubmit={submitText} className="flex flex-col gap-3 flex-1">
                  {isWordCloud ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-on-surface-variant">
                          {reachedWordCloudLimit
                            ? `已達本題上限（${WORDCLOUD_MAX_SUBMISSIONS}/${WORDCLOUD_MAX_SUBMISSIONS}）`
                            : `還可送出 ${remainingWordCloud} 個不同關鍵字`}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            reachedWordCloudLimit
                              ? 'bg-surface-container text-outline'
                              : 'bg-primary/10 text-primary'
                          }`}
                        >
                          {sentTexts.length} / {WORDCLOUD_MAX_SUBMISSIONS}
                        </span>
                      </div>
                      <input
                        type="text"
                        maxLength={40}
                        disabled={isClosed || reachedWordCloudLimit}
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        placeholder={
                          reachedWordCloudLimit
                            ? `已達本題上限（${WORDCLOUD_MAX_SUBMISSIONS}/${WORDCLOUD_MAX_SUBMISSIONS}）`
                            : '輸入 1–2 個關鍵字（每人最多 3 次）'
                        }
                        className="w-full rounded-xl bg-surface-lowest border border-outline-variant/70 focus:border-primary focus:outline-none disabled:bg-surface-low disabled:text-outline px-4 py-3.5 text-base text-on-surface"
                      />
                    </div>
                  ) : (
                    <textarea
                      rows={4}
                      maxLength={300}
                      disabled={isClosed}
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="寫下你的想法、疑問或實務案例..."
                      className="w-full rounded-xl bg-surface-lowest border border-outline-variant/70 focus:border-primary focus:outline-none p-4 text-base text-on-surface resize-none"
                    />
                  )}

                  {sentTexts.length > 0 && (
                    <div className="rounded-xl bg-surface-low border border-outline-variant/50 p-3.5">
                      <div className="text-xs text-on-surface-variant mb-2">
                        {isWordCloud
                          ? `你已送出的關鍵字（${sentTexts.length}/${WORDCLOUD_MAX_SUBMISSIONS}）：`
                          : '你剛才送出的內容：'}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {sentTexts.map((t, i) => (
                          <span
                            key={`${t}-${i}`}
                            className="rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-auto pt-2 flex flex-col items-center gap-2">
                    <button
                      type="submit"
                      disabled={isClosed || reachedWordCloudLimit || !textInput.trim()}
                      className="w-full py-3.5 px-6 rounded-full bg-primary hover:bg-primary-container disabled:opacity-40 text-white font-medium text-base tracking-wide active:scale-[0.98] transition-all"
                    >
                      {reachedWordCloudLimit
                        ? `已達送出上限（${WORDCLOUD_MAX_SUBMISSIONS}/${WORDCLOUD_MAX_SUBMISSIONS}）`
                        : '送出回答'}
                    </button>
                    <p className="text-xs text-on-surface-variant text-center">
                      {isWordCloud
                        ? `每人最多可送出 ${WORDCLOUD_MAX_SUBMISSIONS} 個不同關鍵字，送出後將即時顯示於課堂投影畫面`
                        : '送出後將即時顯示於課堂投影畫面'}
                    </p>
                  </div>
                </form>
              );
            })()}

            {/* Pin on Image */}
            {aq.question.type === 'pin' && (
              <div className="space-y-4">
                <div
                  onClick={(e) => {
                    if (isClosed) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                    setPinPos({ x, y });
                  }}
                  className="relative w-full rounded-xl overflow-hidden border-2 border-outline-variant/80 bg-surface-lowest cursor-crosshair select-none"
                >
                  {aq.screenshotDataUrl ? (
                    <img
                      src={aq.screenshotDataUrl}
                      alt="點擊圖片標記位置"
                      draggable={false}
                      className="w-full block select-none"
                    />
                  ) : (
                    <div className="aspect-video flex items-center justify-center text-xs text-outline">
                      無底圖
                    </div>
                  )}

                  {pinPos && (
                    <div
                      style={{
                        left: `${pinPos.x * 100}%`,
                        top: `${pinPos.y * 100}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-full pointer-events-none"
                    >
                      <MapPin className="w-8 h-8 text-primary fill-[#b6f171] drop-shadow-md" />
                    </div>
                  )}
                </div>

                <p className="text-xs text-on-surface-variant text-center">
                  {pinPos ? '可再點其他位置調整標點，確認後按下方送出' : '請直接點擊上方圖片標記你的答案位置'}
                </p>

                <button
                  type="button"
                  disabled={isClosed || !pinPos}
                  onClick={submitPin}
                  className="w-full py-3.5 px-6 rounded-full bg-primary hover:bg-primary-container disabled:opacity-40 text-white font-medium text-base tracking-wide active:scale-[0.98] transition-all"
                >
                  {state.mySubmitted ? '更新標點位置' : '送出標點位置'}
                </button>
              </div>
            )}

            {/* Slide Drawing */}
            {aq.question.type === 'drawing' && (
              <StudentDrawingPad
                key={`${aq.question.id}#${aq.roundNumber}#${aq.screenshotDataUrl || ''}`}
                draftKey={cloud ? 'soil-ink:'+cloud.room+':'+aq.question.id+':'+aq.roundNumber : undefined}
                backgroundDataUrl={aq.screenshotDataUrl}
                disabled={Boolean(isClosed)}
                submitted={Boolean(state.mySubmitted)}
                onSubmit={submitDrawing}
              />
            )}
          </>
        )}
      </main>

      {/* Stitch Slide Zoom Modal */}
      {zoomScreenshot && aq?.screenshotDataUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/75 backdrop-blur-xs p-4"
          onClick={() => setZoomScreenshot(false)}
        >
          <div
            className="relative w-full max-w-2xl bg-surface rounded-xl overflow-hidden border border-outline-variant"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomScreenshot(false)}
              className="absolute top-3 right-3 z-10 bg-surface/90 text-on-surface rounded-full p-1.5 border border-outline-variant/60 hover:bg-surface-container"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={aq.screenshotDataUrl}
              alt="放大簡報畫面"
              className="w-full max-h-[82vh] object-contain bg-surface-low"
            />
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-primary text-white font-medium px-5 py-2.5 text-sm shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
