import { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  Square,
  Mic,
  RotateCcw,
  SlidersHorizontal,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { SENTENCES, SentenceItem, AudioContourData, WeekId, SessionId } from './types';
import { SentenceSelector } from './components/SentenceSelector';
import { PitchCanvas } from './components/PitchCanvas';
import {
  loadModelAudio,
  playAudioBuffer,
  stopAudioPlayback,
  fetchModelAudioStatus,
  ModelAudioStatus,
} from './audio/modelAudio';
import { LearnerAudioRecorder, ensureAudioContext } from './audio/recorder';

export default function App() {
  const [selectedSentence, setSelectedSentence] = useState<SentenceItem>(SENTENCES[0]);
  const [selectedWeekId, setSelectedWeekId] = useState<WeekId>(1);
  const [selectedSessionId, setSelectedSessionId] = useState<SessionId>(1);

  // Model audio & pitch state keyed by sentenceId
  const [modelContours, setModelContours] = useState<Record<string, AudioContourData>>({});
  const [isLoadingModel, setIsLoadingModel] = useState<boolean>(false);
  const [modelError, setModelError] = useState<string | null>(null);

  // Learner audio & pitch state keyed by sentenceId
  const [learnerContours, setLearnerContours] = useState<Record<string, AudioContourData>>({});
  const [recordingStatus, setRecordingStatus] = useState<
    'idle' | 'requesting' | 'recording' | 'processing' | 'done'
  >('idle');
  const [prepCountdown, setPrepCountdown] = useState<number>(0);
  const [recordingElapsed, setRecordingElapsed] = useState<number>(0);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);

  // Playback state
  const [playbackState, setPlaybackState] = useState<{
    type: 'model' | 'learner' | null;
    currentTime: number;
  }>({ type: null, currentTime: 0 });

  // Sync selectedWeekId and selectedSessionId when selectedSentence changes
  useEffect(() => {
    if (selectedSentence.weekId !== selectedWeekId) {
      setSelectedWeekId(selectedSentence.weekId);
    }
    if (selectedSentence.sessionId !== selectedSessionId) {
      setSelectedSessionId(selectedSentence.sessionId);
    }
  }, [selectedSentence, selectedWeekId, selectedSessionId]);

  // Keyboard navigation (ArrowLeft / ArrowRight) for easy sentence navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        recordingStatus === 'recording' ||
        recordingStatus === 'requesting' ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement
      ) {
        return;
      }

      const sessionSentences = SENTENCES.filter((s) => s.sessionId === selectedSessionId);
      const currIdx = sessionSentences.findIndex((s) => s.id === selectedSentence.id);

      if (e.key === 'ArrowLeft' && currIdx > 0) {
        e.preventDefault();
        setSelectedSentence(sessionSentences[currIdx - 1]);
      } else if (e.key === 'ArrowRight' && currIdx < sessionSentences.length - 1) {
        e.preventDefault();
        setSelectedSentence(sessionSentences[currIdx + 1]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [recordingStatus, selectedSessionId, selectedSentence.id]);

  // Comparison Display options
  const [showModelOnly, setShowModelOnly] = useState<boolean>(false);
  const [showLearnerOnly, setShowLearnerOnly] = useState<boolean>(false);

  // Static model audio readiness status
  const [modelAudioStatus, setModelAudioStatus] = useState<ModelAudioStatus | null>(null);

  const recorderRef = useRef<LearnerAudioRecorder | null>(null);
  const playbackTimerRef = useRef<number | null>(null);
  const prepTimerRef = useRef<number | null>(null);
  const prepAbortRef = useRef<boolean>(false);

  // Check static model audio asset availability on mount
  useEffect(() => {
    fetchModelAudioStatus().then(setModelAudioStatus);
  }, []);

  const currentModelContour = modelContours[selectedSentence.id] || null;
  const currentLearnerContour = learnerContours[selectedSentence.id] || null;

  // Cleanup on unmount or sentence switch
  useEffect(() => {
    stopAudioPlayback();
    if (playbackTimerRef.current) {
      clearInterval(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
    if (prepTimerRef.current) {
      clearTimeout(prepTimerRef.current);
      prepTimerRef.current = null;
    }
    prepAbortRef.current = true;
    if (recorderRef.current) {
      recorderRef.current.cancel();
    }
    setPlaybackState({ type: null, currentTime: 0 });
    setRecordingStatus('idle');
    setPrepCountdown(0);
    setModelError(null);
    setRecordingError(null);
    setMicLevel(0);
  }, [selectedSentence.id]);

  // Listen to Model Handler
  const handleListenToModel = async () => {
    if (playbackState.type === 'model') {
      stopAudioPlayback();
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
      setPlaybackState({ type: null, currentTime: 0 });
      return;
    }

    try {
      setModelError(null);
      let contour = currentModelContour;

      if (!contour) {
        setIsLoadingModel(true);
        contour = await loadModelAudio(selectedSentence);
        setModelContours((prev) => ({ ...prev, [selectedSentence.id]: contour! }));
        setIsLoadingModel(false);
      }

      if (!contour || !contour.audioBuffer) {
        throw new Error('No audio buffer available');
      }

      const duration = contour.audioBuffer.duration;

      // Stop any other active playback and timers
      stopAudioPlayback();
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);

      // Start actual audio playback (awaits running AudioContext)
      await playAudioBuffer(contour.audioBuffer, () => {
        if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
        setPlaybackState({ type: null, currentTime: 0 });
      });

      const startTime = performance.now();
      setPlaybackState({ type: 'model', currentTime: 0 });

      playbackTimerRef.current = window.setInterval(() => {
        const elapsed = (performance.now() - startTime) / 1000;
        if (elapsed >= duration) {
          if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
          setPlaybackState({ type: null, currentTime: 0 });
        } else {
          setPlaybackState({ type: 'model', currentTime: elapsed });
        }
      }, 30);
    } catch (err: unknown) {
      setIsLoadingModel(false);
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
      setPlaybackState({ type: null, currentTime: 0 });
      const msg = err instanceof Error ? err.message : String(err);
      setModelError(msg);
    }
  };

  // Record Voice Handler with clear status states and live microphone level
  const handleToggleRecord = async () => {
    setRecordingError(null);

    stopAudioPlayback();
    if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
    setPlaybackState({ type: null, currentTime: 0 });

    if (recordingStatus === 'requesting') {
      // Abort preparation if user clicks again while preparing
      prepAbortRef.current = true;
      if (prepTimerRef.current) {
        clearTimeout(prepTimerRef.current);
        prepTimerRef.current = null;
      }
      if (recorderRef.current) {
        recorderRef.current.cancel();
      }
      setRecordingStatus('idle');
      setPrepCountdown(0);
      setMicLevel(0);
      return;
    }

    if (recordingStatus === 'recording') {
      // Stop recording
      if (recorderRef.current) {
        try {
          setRecordingStatus('processing');
          setMicLevel(0);
          const contour = await recorderRef.current.stop();
          setLearnerContours((prev) => ({ ...prev, [selectedSentence.id]: contour }));
          setRecordingStatus('done');
        } catch (err: unknown) {
          setRecordingStatus('idle');
          setMicLevel(0);
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('NO_AUDIBLE_SPEECH')) {
            setRecordingError(
              'No audible sound was detected from your microphone. Please verify that your microphone is unmuted, has permission, and try speaking again.'
            );
          } else if (msg.includes('NotAllowedError') || msg.includes('PermissionDeniedError')) {
            setRecordingError(
              'Microphone access was denied. Please allow microphone access in your browser or system preferences.'
            );
          } else {
            setRecordingError(`Recording notice: ${msg}`);
          }
        }
      }
    } else {
      // Start recording with visible two-second countdown (2, 1) on every attempt
      try {
        if (!recorderRef.current) {
          recorderRef.current = new LearnerAudioRecorder();
        }
        prepAbortRef.current = false;
        setRecordingElapsed(0);
        setMicLevel(0);
        setRecordingStatus('requesting');
        setPrepCountdown(2);

        // 1. Kick off hardware initialization concurrently during countdown
        const initPromise = recorderRef.current.prepare({
          onMicLevel: (lvl) => {
            setMicLevel(lvl);
          },
        });

        // 2. Visible two-second countdown: 2, 1
        // T=0s to 1s: displays 2
        await new Promise<void>((resolve) => {
          prepTimerRef.current = window.setTimeout(resolve, 1000);
        });
        if (prepAbortRef.current) return;

        // T=1s to 2s: displays 1
        setPrepCountdown(1);
        await new Promise<void>((resolve) => {
          prepTimerRef.current = window.setTimeout(resolve, 1000);
        });
        if (prepAbortRef.current) return;

        // Preparation countdown finished; clear number
        setPrepCountdown(0);

        // 3. Wait until the microphone and recording system are actually ready
        // If hardware initialization takes longer than 2 seconds, continues showing "Preparing microphone…"
        await initPromise;
        if (prepAbortRef.current) return;

        // 4. Start recording and display "Recording — Speak now!" only after capture has started
        await recorderRef.current.startCapture({
          onRecordingStarted: () => {
            // ONLY show "Speak now!" once microphone is actively recording
            setRecordingStatus('recording');
          },
          onProgress: (elapsed) => {
            setRecordingElapsed(elapsed);
          },
        });
      } catch (err: unknown) {
        if (prepAbortRef.current) return;
        setRecordingStatus('idle');
        setPrepCountdown(0);
        setMicLevel(0);
        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('NotAllowedError') ||
          msg.includes('PermissionDeniedError') ||
          msg.includes('Permission denied')
        ) {
          setRecordingError(
            'Microphone access was denied. Please allow microphone permission in your browser or macOS settings.'
          );
        } else if (
          msg.includes('NotFoundError') ||
          msg.includes('NO_MIC_TRACKS') ||
          msg.includes('DevicesNotFoundError')
        ) {
          setRecordingError(
            'No microphone input detected. Please connect or select a microphone in your system preferences.'
          );
        } else {
          setRecordingError(`Could not access microphone: ${msg}`);
        }
      }
    }
  };

  // Listen to My Recording Handler
  const handleListenToLearner = async () => {
    if (!currentLearnerContour || !currentLearnerContour.audioBuffer) return;

    if (playbackState.type === 'learner') {
      stopAudioPlayback();
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
      setPlaybackState({ type: null, currentTime: 0 });
      return;
    }

    try {
      const duration = currentLearnerContour.audioBuffer.duration;

      stopAudioPlayback();
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);

      // Start actual audio playback (awaits running AudioContext)
      await playAudioBuffer(currentLearnerContour.audioBuffer, () => {
        if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
        setPlaybackState({ type: null, currentTime: 0 });
      });

      const startTime = performance.now();
      setPlaybackState({ type: 'learner', currentTime: 0 });

      playbackTimerRef.current = window.setInterval(() => {
        const elapsed = (performance.now() - startTime) / 1000;
        if (elapsed >= duration) {
          if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
          setPlaybackState({ type: null, currentTime: 0 });
        } else {
          setPlaybackState({ type: 'learner', currentTime: elapsed });
        }
      }, 30);
    } catch (err: unknown) {
      if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
      setPlaybackState({ type: null, currentTime: 0 });
      console.error('Learner playback error:', err);
    }
  };

  // Try Again Handler
  const handleTryAgain = () => {
    stopAudioPlayback();
    if (playbackTimerRef.current) clearInterval(playbackTimerRef.current);
    if (prepTimerRef.current) {
      clearTimeout(prepTimerRef.current);
      prepTimerRef.current = null;
    }
    prepAbortRef.current = true;
    if (recorderRef.current) {
      recorderRef.current.cancel();
    }
    setPlaybackState({ type: null, currentTime: 0 });

    setLearnerContours((prev) => {
      const updated = { ...prev };
      delete updated[selectedSentence.id];
      return updated;
    });
    setRecordingStatus('idle');
    setPrepCountdown(0);
    setRecordingElapsed(0);
    setMicLevel(0);
    setRecordingError(null);
  };

  // Compare mode toggle
  const handleToggleCompare = () => {
    if (!showModelOnly && !showLearnerOnly) {
      setShowModelOnly(true);
    } else if (showModelOnly) {
      setShowModelOnly(false);
      setShowLearnerOnly(true);
    } else {
      setShowModelOnly(false);
      setShowLearnerOnly(false);
    }
  };

  const showModel = !showLearnerOnly;
  const showLearner = !showModelOnly;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center font-bold text-white shadow-sm ring-1 ring-white/20 text-sm">
              E
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white leading-tight">ECHO — English Intonation Practice</h1>
              </div>
              <p className="text-[11px] text-slate-400">
                English sentence-level intonation training (Weeks 1–4)
              </p>
            </div>
          </div>

          {/* Quick status pill */}
          <div className="text-xs text-slate-400 flex items-center gap-1.5 bg-slate-800/50 px-3 py-1 rounded-lg border border-slate-800">
            {modelAudioStatus?.allCached ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Model Audio Ready</span>
              </>
            ) : modelAudioStatus ? (
              <>
                <Info className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300">{modelAudioStatus.message}</span>
              </>
            ) : (
              <>
                <Info className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-300">Checking Model Audio</span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Container with reduced vertical spacing */}
      <main className="max-w-4xl w-full mx-auto px-4 py-3 flex-1 flex flex-col gap-3">
        {/* Sentence Selection */}
        <section>
          <SentenceSelector
            selectedWeekId={selectedWeekId}
            onSelectWeek={setSelectedWeekId}
            selectedSessionId={selectedSessionId}
            onSelectSession={setSelectedSessionId}
            selectedSentence={selectedSentence}
            onSelectSentence={(s) => {
              setSelectedSentence(s);
              ensureAudioContext();
            }}
            disabled={recordingStatus === 'recording' || recordingStatus === 'requesting'}
          />
        </section>

        {/* Current Active Sentence Card - Displays only ONE sentence at a time */}
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col items-center text-center relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800/90 text-xs font-semibold text-slate-300 border border-slate-700/60">
              Week {selectedSentence.weekId} &bull; Session {selectedSentence.sessionId} &bull; #{selectedSentence.number} of 15
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-semibold">
              {selectedSentence.category}
            </span>
          </div>

          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-white mb-1">
            &ldquo;{selectedSentence.text}&rdquo;
          </h2>

          {/* Recording Status Banners */}
          {recordingStatus === 'requesting' && (
            <div className="w-full mt-2.5 p-3 rounded-xl bg-amber-950/60 border border-amber-600/70 text-amber-200 text-sm font-medium flex items-center justify-center gap-3 shadow-md">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              <span className="font-semibold text-amber-100">Preparing microphone…</span>
              <span className="font-mono text-base font-bold px-2.5 py-0.5 rounded-md bg-amber-900/90 text-amber-200 border border-amber-700/80 min-w-8 text-center shadow-inner">
                {prepCountdown > 0 ? prepCountdown : '…'}
              </span>
            </div>
          )}

          {recordingStatus === 'recording' && (
            <div className="w-full mt-2.5 p-3 rounded-xl bg-rose-950/70 border border-rose-500/80 text-white flex flex-col gap-2.5 shadow-lg shadow-rose-950/50">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5 font-bold text-base">
                  <span className="w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping" />
                  <span className="text-rose-100">Recording — Speak now!</span>
                </div>
                <span className="font-mono text-xs px-2.5 py-1 rounded bg-rose-900/80 text-rose-200 border border-rose-700/60 font-medium">
                  {Math.floor(recordingElapsed / 60)}:
                  {String(Math.floor(recordingElapsed % 60)).padStart(2, '0')}
                </span>
              </div>

              {/* Live Microphone Sound Level Meter */}
              <div className="flex items-center gap-2.5 bg-slate-900/85 px-3 py-1.5 rounded-lg border border-rose-900/40 text-xs">
                <span className="text-slate-400 font-medium shrink-0">Mic Input:</span>
                <div className="flex-1 h-2.5 bg-slate-800 rounded-full overflow-hidden p-0.5 flex items-center">
                  <div
                    className={`h-full rounded-full transition-all duration-75 ${
                      micLevel > 0.08
                        ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50'
                        : 'bg-slate-500/80'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, Math.round(micLevel * 100)))}%` }}
                  />
                </div>
                <span
                  className={`font-mono text-[11px] min-w-10 text-right font-semibold ${
                    micLevel > 0.08 ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {micLevel > 0.08 ? `${Math.round(micLevel * 100)}%` : 'Quiet'}
                </span>
              </div>
            </div>
          )}

          {recordingStatus === 'processing' && (
            <div className="w-full mt-2.5 p-2.5 rounded-xl bg-indigo-950/50 border border-indigo-600/50 text-indigo-200 text-sm font-medium flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-ping" />
              <span>Recording finished. Extracting pitch contour...</span>
            </div>
          )}

          {recordingStatus === 'done' && currentLearnerContour && (
            <div className="w-full mt-2 p-2 rounded-xl bg-emerald-950/30 border border-emerald-600/40 text-emerald-200 text-xs font-medium flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Recording complete! Compare your pitch contour with the model below.</span>
            </div>
          )}

          {/* Errors */}
          {modelError && (
            <div className="w-full mt-2.5 p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs text-left flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-300">Model Audio Notice</p>
                <p className="mt-0.5 text-amber-200/90 leading-relaxed">{modelError}</p>
              </div>
            </div>
          )}

          {recordingError && (
            <div className="w-full mt-2.5 p-3 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-200 text-xs text-left flex items-start gap-2">
              <Info className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-rose-300">Microphone Notice</p>
                <p className="mt-0.5 text-rose-200/90">{recordingError}</p>
              </div>
            </div>
          )}
        </section>

        {/* Action Controls Toolbar - Moved directly below sentence card and ABOVE pitch graph */}
        <section className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-3">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            {/* 1. Listen to Model */}
            <button
              type="button"
              onClick={handleListenToModel}
              disabled={isLoadingModel || recordingStatus === 'recording'}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-medium text-sm transition-all cursor-pointer ${
                playbackState.type === 'model'
                  ? 'bg-indigo-600 text-white ring-2 ring-indigo-400/50'
                  : 'bg-indigo-950/70 hover:bg-indigo-900/80 border border-indigo-700/60 text-indigo-200'
              } ${isLoadingModel || recordingStatus === 'recording' ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {playbackState.type === 'model' ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop Model</span>
                </>
              ) : isLoadingModel ? (
                <span>Loading...</span>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Listen to Model</span>
                </>
              )}
            </button>

            {/* 2. Record My Voice */}
            <button
              type="button"
              onClick={handleToggleRecord}
              disabled={isLoadingModel || playbackState.type !== null}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-medium text-sm transition-all cursor-pointer ${
                recordingStatus === 'recording'
                  ? 'bg-rose-600 text-white ring-2 ring-rose-400'
                  : recordingStatus === 'requesting'
                  ? 'bg-amber-700 text-white animate-pulse'
                  : 'bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/60 text-rose-200'
              } ${isLoadingModel || playbackState.type !== null ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {recordingStatus === 'recording' ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop Recording</span>
                </>
              ) : recordingStatus === 'requesting' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-200 animate-ping" />
                  <span>Preparing microphone… {prepCountdown > 0 ? `(${prepCountdown})` : ''}</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>Record My Voice</span>
                </>
              )}
            </button>

            {/* 3. Listen to My Recording */}
            <button
              type="button"
              onClick={handleListenToLearner}
              disabled={!currentLearnerContour || recordingStatus === 'recording' || isLoadingModel}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-medium text-sm transition-all cursor-pointer ${
                playbackState.type === 'learner'
                  ? 'bg-emerald-600 text-white ring-2 ring-emerald-400/50'
                  : currentLearnerContour
                  ? 'bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-800/60 text-emerald-200'
                  : 'bg-slate-900 border border-slate-800/80 text-slate-500 opacity-50 cursor-not-allowed'
              }`}
            >
              {playbackState.type === 'learner' ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop Voice</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Listen to My Recording</span>
                </>
              )}
            </button>

            {/* 4. Compare Pitch */}
            <button
              type="button"
              onClick={handleToggleCompare}
              disabled={!currentModelContour && !currentLearnerContour}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-medium text-sm transition-all cursor-pointer ${
                showModelOnly
                  ? 'bg-indigo-900/70 border border-indigo-600 text-indigo-200'
                  : showLearnerOnly
                  ? 'bg-emerald-900/70 border border-emerald-600 text-emerald-200'
                  : 'bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200'
              } ${!currentModelContour && !currentLearnerContour ? 'opacity-50 cursor-not-allowed' : ''}`}
              title="Toggle view: Both overlays, Model only, or Learner only"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>
                {showModelOnly ? 'Model Only' : showLearnerOnly ? 'Voice Only' : 'Compare Pitch'}
              </span>
            </button>

            {/* 5. Try Again */}
            <button
              type="button"
              onClick={handleTryAgain}
              disabled={!currentLearnerContour || recordingStatus === 'recording'}
              className={`col-span-2 md:col-span-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-medium text-sm transition-all cursor-pointer ${
                currentLearnerContour && recordingStatus !== 'recording'
                  ? 'bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200'
                  : 'bg-slate-900 border border-slate-800/80 text-slate-500 opacity-50 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Try Again</span>
            </button>
          </div>
        </section>

        {/* Pitch Visualization Canvas */}
        <section>
          <PitchCanvas
            modelContour={currentModelContour}
            learnerContour={currentLearnerContour}
            showModel={showModel}
            showLearner={showLearner}
            sentenceText={selectedSentence.text}
            words={selectedSentence.words}
            playbackProgress={playbackState}
          />
        </section>

        {/* Compact Practice Tip for Students */}
        <section className="bg-slate-900/40 border border-slate-800/60 rounded-xl p-3 text-xs text-slate-400 leading-relaxed">
          <div className="flex items-center gap-2 font-semibold text-slate-300 mb-1">
            <Info className="w-4 h-4 text-indigo-400" />
            <span>Practice Guide</span>
          </div>
          <p className="text-slate-400">
            Pitch is displayed in relative semitones normalized to your natural speaking baseline (0 st = median pitch), and leading/trailing silence is automatically trimmed for clear comparison.
          </p>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-900 py-2.5 text-center text-[11px] text-slate-600">
        ECHO &bull; Acoustic Intonation Analysis &bull; Real F0 Measurement (YIN)
      </footer>
    </div>
  );
}
