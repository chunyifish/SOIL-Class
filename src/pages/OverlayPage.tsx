import React, { useCallback, useEffect, useRef, useState } from 'react';
import { SessionSnapshot } from '../shared/types';
import { DrawingCanvas } from '../components/overlay/DrawingCanvas';
import { FloatingDock } from '../components/overlay/FloatingDock';
import { NamePickerModal } from '../components/overlay/NamePickerModal';
import { QrJoinCard } from '../components/overlay/QrJoinCard';
import { ResultsPanel } from '../components/overlay/ResultsPanel';
import { TimerWidget } from '../components/overlay/TimerWidget';
import { AiQuestionModal } from '../components/overlay/AiQuestionModal';
import { ScreenSnipOverlay } from '../components/overlay/ScreenSnipOverlay';
import { DanmakuLayer } from '../components/overlay/DanmakuLayer';
import { LeaderboardPanel } from '../components/overlay/LeaderboardPanel';
import { EndClassModal } from '../components/overlay/EndClassModal';

export const OverlayPage: React.FC = () => {
  useEffect(() => {
    document.title = '';
  }, []);

  const [session, setSession] = useState<SessionSnapshot | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [drawingMode, setDrawingMode] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [showTimer, setShowTimer] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [showQr, setShowQr] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const sessionRef = useRef<SessionSnapshot | null>(null);
  sessionRef.current = session;

  // Snip-to-Question two-step state:
  // 1) snipRawUrl != null -> ScreenSnipOverlay active (drag to crop or use full page)
  // 2) croppedUrl != null -> AiQuestionModal active (pick question type -> AI -> launch)
  const [snipRawUrl, setSnipRawUrl] = useState<string | null>(null);
  const [croppedUrl, setCroppedUrl] = useState<string | null>(null);

  const isDraggingRef = useRef(false);
  const pointerOverInteractiveRef = useRef(false);
  const lastMouseRef = useRef<{ x: number; y: number } | null>(null);
  const lastSentInteractiveRef = useRef<boolean | null>(null);
  const lastQuestionIdRef = useRef<string | null>(null);

  // 僅在「全螢幕框選截圖」或「抽籤彈窗」時鎖定全螢幕互動；
  // 選題膠囊列與右下角審題卡採無遮罩設計，空白處維持可穿透操作投影片！
  const isBlockingModal = Boolean(snipRawUrl || showPicker || showEndModal);

  const pushInteractive = useCallback((interactive: boolean) => {
    if (lastSentInteractiveRef.current === interactive) return;
    lastSentInteractiveRef.current = interactive;
    window.soilAPI?.setOverlayInteractive(interactive);
  }, []);

  const recomputeInteractivity = useCallback(
    (isDrawing: boolean, blocking: boolean) => {
      const shouldBeInteractive =
        isDrawing || blocking || isDraggingRef.current || pointerOverInteractiveRef.current;
      pushInteractive(shouldBeInteractive);
    },
    [pushInteractive]
  );

  const checkPointInteractive = useCallback(
    (x: number, y: number, isDrawing: boolean, blocking: boolean) => {
      const el = document.elementFromPoint(x, y);
      pointerOverInteractiveRef.current = Boolean(el?.closest('[data-overlay-interactive="true"]'));
      recomputeInteractivity(isDrawing, blocking);
    },
    [recomputeInteractivity]
  );

  const handleHoverChange = useCallback(
    (hovering: boolean) => {
      if (hovering) {
        pointerOverInteractiveRef.current = true;
        recomputeInteractivity(drawingMode, isBlockingModal);
      } else if (lastMouseRef.current) {
        checkPointInteractive(
          lastMouseRef.current.x,
          lastMouseRef.current.y,
          drawingMode,
          isBlockingModal
        );
      } else {
        pointerOverInteractiveRef.current = false;
        recomputeInteractivity(drawingMode, isBlockingModal);
      }
    },
    [drawingMode, isBlockingModal, recomputeInteractivity, checkPointInteractive]
  );

  const handleDragStateChange = useCallback(
    (dragging: boolean) => {
      isDraggingRef.current = dragging;
      if (dragging) {
        pushInteractive(true);
      } else if (lastMouseRef.current) {
        checkPointInteractive(
          lastMouseRef.current.x,
          lastMouseRef.current.y,
          drawingMode,
          isBlockingModal
        );
      } else {
        recomputeInteractivity(drawingMode, isBlockingModal);
      }
    },
    [drawingMode, isBlockingModal, pushInteractive, checkPointInteractive, recomputeInteractivity]
  );

  // 全域滑鼠命中偵測：Electron setIgnoreMouseEvents(true, { forward: true }) 會持續轉發 mousemove，
  // 透過 elementFromPoint 判斷是否停留在任一互動卡片上，徹底避免計數器漂移或無法點選/拖曳。
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      if (isDraggingRef.current || drawingMode || isBlockingModal) {
        pushInteractive(true);
        return;
      }
      checkPointInteractive(e.clientX, e.clientY, drawingMode, isBlockingModal);
    };

    window.addEventListener('mousemove', onMouseMove, true);
    return () => window.removeEventListener('mousemove', onMouseMove, true);
  }, [drawingMode, isBlockingModal, pushInteractive, checkPointInteractive]);

  useEffect(() => {
    recomputeInteractivity(drawingMode, isBlockingModal);
  }, [drawingMode, isBlockingModal, recomputeInteractivity]);

  const startSnipCapture = useCallback(async () => {
    setDrawingMode(false);
    setCroppedUrl(null);
    setShowPicker(false);
    const captured = await window.soilAPI?.captureScreen();
    if (captured) {
      setSnipRawUrl(captured);
    }
  }, []);

  useEffect(() => {
    const api = window.soilAPI;
    if (!api) return;

    api.getSession().then(setSession);
    const unsubSession = api.onSessionUpdate((snap) => {
      setSession(snap);
      const activeId = snap.activeQuestion?.question.id || null;
      if (activeId && activeId !== lastQuestionIdRef.current) {
        lastQuestionIdRef.current = activeId;
        // 送出題目時先不自動彈出結果視窗，避免擋到投影片畫面；由老師按下方工具列再展開
        setShowResults(false);
      } else if (!activeId) {
        lastQuestionIdRef.current = null;
        setShowResults(false);
        pointerOverInteractiveRef.current = false;
        recomputeInteractivity(false, false);
      }
    });

    return () => unsubSession();
  }, [recomputeInteractivity]);

  useEffect(() => {
    const api = window.soilAPI;
    if (!api) return;
    const unsubCmd = api.onOverlayCommand((cmd) => {
      if (cmd === 'snip-question') {
        startSnipCapture();
      } else if (cmd === 'toggle-draw') {
        setDrawingMode((v) => !v);
      } else if (cmd === 'stop-question') {
        window.soilAPI?.closeQuestion();
        setShowResults(true);
      } else if (cmd === 'toggle-timer') {
        setShowTimer((v) => !v);
      } else if (cmd === 'toggle-picker') {
        setShowPicker((v) => !v);
      } else if (cmd === 'toggle-qr') {
        setShowQr((v) => !v);
      } else if (cmd === 'toggle-danmaku') {
        const cur = Boolean(sessionRef.current?.danmakuEnabled);
        void window.soilAPI?.toggleDanmaku({ enabled: !cur });
      } else if (cmd === 'toggle-leaderboard') {
        setShowLeaderboard((v) => !v);
      }
    });
    return () => unsubCmd();
  }, [startSnipCapture]);

  const handleCloseAiModal = useCallback(() => {
    setCroppedUrl(null);
    pointerOverInteractiveRef.current = false;
  }, []);

  const handleLaunchedAiModal = useCallback(() => {
    setShowResults(false);
  }, []);

  if (!session) return null;

  const connectedCount = session.participants.filter((p) => p.connected).length;

  return (
    <div className="fixed inset-0 pointer-events-none">
      <DrawingCanvas active={drawingMode} onExit={() => setDrawingMode(false)} />

      {/* Step 1: Fullscreen Region Snip Overlay */}
      <ScreenSnipOverlay
        fullScreenshotUrl={snipRawUrl}
        onConfirmCrop={(cropped) => {
          setSnipRawUrl(null);
          setCroppedUrl(cropped);
        }}
        onCancel={() => {
          setSnipRawUrl(null);
          pointerOverInteractiveRef.current = false;
        }}
      />

      {/* Step 2: Choose Question Type -> AI Assist -> Launch */}
      <AiQuestionModal
        visible={Boolean(croppedUrl)}
        screenshotUrl={croppedUrl}
        onResnip={startSnipCapture}
        onClose={handleCloseAiModal}
        onLaunched={handleLaunchedAiModal}
        onHoverChange={handleHoverChange}
        onDragStateChange={handleDragStateChange}
      />

      {/* 截圖期間僅視覺隱藏而不卸載元件，完整保留工具列收合狀態與各懸浮卡片拖曳位置 */}
      <div className={snipRawUrl ? 'hidden' : undefined}>
        <DanmakuLayer
          enabled={Boolean(session.danmakuEnabled)}
          anonymous={session.danmakuAnonymous ?? true}
          messages={session.danmakuMessages || []}
        />

        {session.connection.tunnelError && <div role="alert" className="fixed top-3 left-3 bg-red-700 text-white rounded-lg p-2">{session.connection.tunnelError}</div>}
        <QrJoinCard
          visible={showQr}
          courseName={session.courseName}
          participantCount={connectedCount}
          connection={session.connection}
          onClose={() => {
            pointerOverInteractiveRef.current = false;
            setShowQr(false);
          }}
          onHoverChange={handleHoverChange}
          onDragStateChange={handleDragStateChange}
        />

        <TimerWidget
          visible={showTimer}
          initialSeconds={session.activeQuestion?.question.durationSeconds || 45}
          onClose={() => {
            pointerOverInteractiveRef.current = false;
            setShowTimer(false);
          }}
          onHoverChange={handleHoverChange}
          onDragStateChange={handleDragStateChange}
        />

        <ResultsPanel
          visible={showResults && Boolean(session.activeQuestion) && !croppedUrl}
          activeQuestion={session.activeQuestion}
          participantCount={connectedCount}
          onMinimize={() => {
            pointerOverInteractiveRef.current = false;
            setShowResults(false);
          }}
          onHoverChange={handleHoverChange}
          onDragStateChange={handleDragStateChange}
        />

        <NamePickerModal
          visible={showPicker}
          participants={session.participants}
          roster={session.roster}
          onAwardPoints={async (studentId, points, reason) => {
            await window.soilAPI?.awardPoints(studentId, points, reason);
          }}
          onClose={() => {
            pointerOverInteractiveRef.current = false;
            setShowPicker(false);
          }}
          onHoverChange={handleHoverChange}
          onDragStateChange={handleDragStateChange}
        />

        <LeaderboardPanel
          visible={showLeaderboard}
          session={session}
          onClose={() => {
            pointerOverInteractiveRef.current = false;
            setShowLeaderboard(false);
          }}
          onAwardPoints={async (studentId, points, reason) => {
            await window.soilAPI?.awardPoints(studentId, points, reason);
          }}
          onMuteStudent={async (studentId, muted) => {
            await window.soilAPI?.muteStudent(studentId, muted);
          }}
          onToggleDanmaku={async (opts) => {
            await window.soilAPI?.toggleDanmaku(opts);
          }}
          onHoverChange={handleHoverChange}
          onDragStateChange={handleDragStateChange}
        />

        <EndClassModal
          visible={showEndModal}
          courseName={session.courseName}
          participantCount={session.participants.length}
          questionCount={session.historyCount}
          danmakuCount={(session.danmakuMessages || []).length}
          onCancel={() => {
            pointerOverInteractiveRef.current = false;
            setShowEndModal(false);
          }}
          onEndWithExport={async (purgeAfterExport) => {
            const res = await window.soilAPI!.exportAndCleanupSession({
              stopActive: true,
              purgeAfterExport,
            });
            return res;
          }}
          onEndOnly={async () => {
            await window.soilAPI?.stopSession();
          }}
          onHoverChange={handleHoverChange}
        />

        <FloatingDock
          session={session}
          collapsed={dockCollapsed}
          onCollapsedChange={setDockCollapsed}
          drawingMode={drawingMode}
          showResults={showResults}
          showTimer={showTimer}
          showPicker={showPicker}
          showQr={showQr}
          showLeaderboard={showLeaderboard}
          isSnipFlowActive={Boolean(croppedUrl)}
          onStartSnip={startSnipCapture}
          onToggleDraw={() => setDrawingMode((v) => !v)}
          onToggleResults={() => setShowResults((v) => !v)}
          onToggleTimer={() => setShowTimer((v) => !v)}
          onTogglePicker={() => setShowPicker((v) => !v)}
          onToggleQr={() => setShowQr((v) => !v)}
          onToggleDanmaku={() => {
            void window.soilAPI?.toggleDanmaku({ enabled: !session.danmakuEnabled });
          }}
          onToggleLeaderboard={() => setShowLeaderboard((v) => !v)}
          onStopSession={() => setShowEndModal(true)}
          onHoverChange={handleHoverChange}
          onDragStateChange={handleDragStateChange}
        />
      </div>
    </div>
  );
};
