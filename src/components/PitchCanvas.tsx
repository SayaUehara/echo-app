import React, { useMemo } from 'react';
import { AudioContourData, PitchPoint, WordTiming } from '../types';

export type PitchScaleMode = 'hz' | 'semitones';
export type TimeAlignMode = 'raw' | 'trimmed' | 'normalized';

interface PitchCanvasProps {
  modelContour: AudioContourData | null;
  learnerContour: AudioContourData | null;
  showModel: boolean;
  showLearner: boolean;
  sentenceText?: string;
  words?: WordTiming[];
  // Optional legacy props kept for internal compatibility
  scaleMode?: PitchScaleMode;
  timeAlignMode?: TimeAlignMode;
  onToggleScaleMode?: (mode: PitchScaleMode) => void;
  onToggleTimeAlignMode?: (mode: TimeAlignMode) => void;
  playbackProgress?: {
    type: 'model' | 'learner' | null;
    currentTime: number;
  };
}

export const PitchCanvas: React.FC<PitchCanvasProps> = ({
  modelContour,
  learnerContour,
  showModel,
  showLearner,
  sentenceText = '',
  words = [],
  playbackProgress,
}) => {
  // Transform pitch tracks to relative semitones (0 st = median F0)
  // and unify audio, MFA word boundaries, and pitch contours onto a consistent trimmed timeline.
  const {
    transformedModel,
    transformedLearner,
    wordPositions,
    domainX,
    domainY,
    refOnset,
    learnerAlignOffset,
    learnerAlignRatio,
  } = useMemo(() => {
    const hasMfaWords = Boolean(words && words.length > 0);
    const mfaStart = hasMfaWords ? words[0].start : 0;
    const mfaEnd = hasMfaWords ? words[words.length - 1].end : 0;

    // 1. Determine unified trimmed speech timeline [refOnset, refOffset]
    // Always encompasses the complete MFA word span when available, even before model audio loads
    // or when sentences start/end with voiceless consonants outside detected F0.
    const refOnsetVal = hasMfaWords
      ? modelContour
        ? Math.min(mfaStart, modelContour.speechOnset)
        : mfaStart
      : modelContour
      ? modelContour.speechOnset
      : learnerContour
      ? learnerContour.speechOnset
      : 0;

    const refOffsetVal = hasMfaWords
      ? modelContour
        ? Math.max(mfaEnd, modelContour.speechOffset)
        : mfaEnd
      : modelContour
      ? modelContour.speechOffset
      : learnerContour
      ? learnerContour.speechOffset
      : 1.5;

    const refSpan = Math.max(0.2, refOffsetVal - refOnsetVal);

    // 2. Determine horizontal domain with clean left/right breathing room so no words or F0 clip
    const minX = -0.05;
    const maxX = Math.max(0.5, Math.ceil((refSpan + 0.08) * 10) / 10);

    // Voiced intervals for model-learner linear duration alignment
    const modelVoicedStart = modelContour ? modelContour.speechOnset - refOnsetVal : 0;
    const modelVoicedDur = modelContour
      ? Math.max(0.2, modelContour.speechOffset - modelContour.speechOnset)
      : refSpan;

    const learnerOnset = learnerContour ? learnerContour.speechOnset : 0;
    const learnerActiveDur = learnerContour
      ? Math.max(0.2, learnerContour.speechOffset - learnerContour.speechOnset)
      : refSpan;

    const lrnAlignOffset = modelContour ? modelVoicedStart : 0;
    const lrnAlignRatio =
      modelContour || hasMfaWords ? modelVoicedDur / learnerActiveDur : 1.0;

    let minSt = -8;
    let maxSt = 8;

    // 3. Transform Model Pitch Track into refOnsetVal-relative time
    const modPoints: PitchPoint[] = [];
    if (modelContour) {
      const refPitch = modelContour.medianPitch > 0 ? modelContour.medianPitch : 150;
      for (const pt of modelContour.pitchTrack) {
        const tRel = pt.time - refOnsetVal;
        if (tRel < minX || tRel > maxX) continue;

        let f0St: number | null = null;
        if (pt.f0 !== null && pt.f0 > 0) {
          f0St = 12 * Math.log2(pt.f0 / refPitch);
          if (f0St < minSt) minSt = f0St;
          if (f0St > maxSt) maxSt = f0St;
        }
        modPoints.push({ time: tRel, f0: f0St });
      }
    }

    // 4. Transform Learner Pitch Track
    // Aligns learner's active voiced span linearly onto the model's voiced span (or MFA span if unloaded)
    const lrnPoints: PitchPoint[] = [];
    if (learnerContour) {
      const refPitch = learnerContour.medianPitch > 0 ? learnerContour.medianPitch : 150;

      for (const pt of learnerContour.pitchTrack) {
        const tRel = pt.time - learnerOnset;
        if (tRel < -0.05 || tRel > learnerActiveDur + 0.08) continue;

        const tAligned = lrnAlignOffset + tRel * lrnAlignRatio;
        if (tAligned < minX || tAligned > maxX) continue;

        let f0St: number | null = null;
        if (pt.f0 !== null && pt.f0 > 0) {
          f0St = 12 * Math.log2(pt.f0 / refPitch);
          if (f0St < minSt) minSt = f0St;
          if (f0St > maxSt) maxSt = f0St;
        }
        lrnPoints.push({ time: tAligned, f0: f0St });
      }
    }

    // Clamp Y domain in semitones nicely around baseline
    const minY = Math.min(-8, Math.floor(minSt - 1));
    const maxY = Math.max(8, Math.ceil(maxSt + 1));

    // 5. Word positions: preserve exact MFA timestamps relative to refOnsetVal (no artificial 80ms floor)
    let wordList: { word: string; start: number; end: number; center: number }[] = [];
    if (hasMfaWords) {
      wordList = words.map((w) => {
        const tStart = w.start - refOnsetVal;
        const tEnd = Math.max(tStart, w.end - refOnsetVal);
        return {
          word: w.word,
          start: tStart,
          end: tEnd,
          center: (tStart + tEnd) / 2,
        };
      });
    } else if (sentenceText && sentenceText.trim().length > 0) {
      const rawWords = sentenceText.trim().split(/\s+/);
      const weights = rawWords.map((w) => Math.max(2, w.length + 1));
      const totalWeight = weights.reduce((sum, w) => sum + w, 0);
      let currT = 0;
      wordList = rawWords.map((word, i) => {
        const dur = (weights[i] / totalWeight) * refSpan;
        const start = currT;
        const end = currT + dur;
        currT = end;
        return {
          word,
          start,
          end,
          center: (start + end) / 2,
        };
      });
    }

    return {
      transformedModel: modPoints,
      transformedLearner: lrnPoints,
      wordPositions: wordList,
      domainX: { min: minX, max: maxX },
      domainY: { min: minY, max: maxY },
      refOnset: refOnsetVal,
      learnerAlignOffset: lrnAlignOffset,
      learnerAlignRatio: lrnAlignRatio,
    };
  }, [modelContour, learnerContour, words, sentenceText]);

  // Moderately shorter canvas dimensions to fit without scrolling
  const width = 800;
  const height = 245;
  const padLeft = 60;
  const padRight = 24;
  const padTop = 42; // Compact room for spoken word labels
  const padBottom = 26;

  const chartWidth = width - padLeft - padRight;
  const chartHeight = height - padTop - padBottom;

  const timeToX = (t: number) => {
    const ratio = (t - domainX.min) / (domainX.max - domainX.min);
    return padLeft + Math.max(0, Math.min(1, ratio)) * chartWidth;
  };

  const pitchToY = (st: number) => {
    const clamped = Math.max(domainY.min, Math.min(domainY.max, st));
    const span = Math.max(1, domainY.max - domainY.min);
    const ratio = (clamped - domainY.min) / span;
    return padTop + chartHeight - ratio * chartHeight;
  };

  // Convert pitch track into SVG path data with gaps for unvoiced frames
  const createPathD = (track: PitchPoint[]): string => {
    let d = '';
    let inSegment = false;
    let segPoints = 0;
    let lastX = '';
    let lastY = '';

    for (let i = 0; i < track.length; i++) {
      const pt = track[i];
      if (pt.f0 === null || pt.f0 === undefined) {
        if (inSegment && segPoints === 1) {
          // Add micro segment so single point renders as a visible circle with linecap="round"
          d += ` L ${lastX} ${lastY}`;
        }
        inSegment = false;
        segPoints = 0;
        continue;
      }

      const x = timeToX(pt.time).toFixed(1);
      const y = pitchToY(pt.f0).toFixed(1);
      lastX = x;
      lastY = y;

      if (!inSegment) {
        d += ` M ${x} ${y}`;
        inSegment = true;
        segPoints = 1;
      } else {
        d += ` L ${x} ${y}`;
        segPoints++;
      }
    }

    if (inSegment && segPoints === 1) {
      d += ` L ${lastX} ${lastY}`;
    }

    return d.trim();
  };

  const modelPath = useMemo(() => {
    if (!showModel || transformedModel.length === 0) return '';
    return createPathD(transformedModel);
  }, [showModel, transformedModel, domainX, domainY]);

  const learnerPath = useMemo(() => {
    if (!showLearner || transformedLearner.length === 0) return '';
    return createPathD(transformedLearner);
  }, [showLearner, transformedLearner, domainX, domainY]);

  // Semitone tick marks
  const pitchTicks = useMemo(() => {
    const ticks: { value: number; label: string }[] = [];
    const step = 4;
    const start = Math.ceil(domainY.min / step) * step;
    for (let st = start; st <= domainY.max; st += step) {
      const sign = st > 0 ? `+${st}` : `${st}`;
      ticks.push({ value: st, label: st === 0 ? '0 (Base)' : `${sign} st` });
    }
    return ticks;
  }, [domainY]);

  // Time grid ticks (seconds from speech onset)
  const timeTicks = useMemo(() => {
    const ticks: { value: number; label: string }[] = [];
    const step = domainX.max > 2.0 ? 0.5 : 0.25;
    for (let t = 0; t <= domainX.max; t += step) {
      ticks.push({ value: t, label: `${t.toFixed(2)}s` });
    }
    return ticks;
  }, [domainX]);

  // Current playback cursor
  const cursorX = useMemo(() => {
    if (!playbackProgress || playbackProgress.type === null || playbackProgress.currentTime <= 0) {
      return null;
    }
    if (playbackProgress.type === 'model' && modelContour) {
      const t = playbackProgress.currentTime - refOnset;
      if (t < domainX.min || t > domainX.max) return null;
      return timeToX(t);
    }
    if (playbackProgress.type === 'learner' && learnerContour) {
      const tRel = playbackProgress.currentTime - learnerContour.speechOnset;
      const t = learnerAlignOffset + tRel * learnerAlignRatio;
      if (t < domainX.min || t > domainX.max) return null;
      return timeToX(t);
    }
    return null;
  }, [
    playbackProgress,
    modelContour,
    learnerContour,
    refOnset,
    learnerAlignOffset,
    learnerAlignRatio,
    domainX,
  ]);

  return (
    <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-3.5 shadow-sm">
      {/* Top Header: Simple Clean Legend */}
      <div className="flex items-center justify-between gap-3 mb-2 px-1">
        <div className="flex items-center gap-4 text-xs font-medium">
          {modelContour && (
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-1 rounded bg-indigo-500" />
              <span className="text-indigo-300">Model Pitch (F0)</span>
            </div>
          )}
          {learnerContour && (
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-1 rounded bg-emerald-400" />
              <span className="text-emerald-300">Your Voice (F0)</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 text-slate-400">
            <span className="inline-block w-3 border-t border-dashed border-slate-500" />
            <span className="text-[11px] text-slate-400">0 st = Speaker Baseline (Median F0)</span>
          </div>
        </div>

        <span className="text-[11px] text-slate-500 hidden sm:inline">
          Relative Pitch (Semitones) &bull; Auto Silence Trimmed
        </span>
      </div>

      {/* SVG Canvas - Moderately shorter height */}
      <div className="relative w-full aspect-[8/2.5] max-h-[260px] overflow-hidden rounded-xl bg-slate-950 border border-slate-800/80">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full select-none"
          preserveAspectRatio="none"
        >
          {/* Top Word Band Background */}
          <rect
            x={padLeft}
            y={6}
            width={chartWidth}
            height={padTop - 12}
            fill="#0f172a"
            rx="5"
          />

          {/* Spoken Word Labels Positioned by Timing (static, non-highlighting) */}
          {wordPositions.map((item, idx) => {
            const xCenter = timeToX(item.center);
            const xStart = timeToX(item.start);
            const xEnd = timeToX(item.end);

            return (
              <g key={`word-${idx}-${item.word}`}>
                {/* Word time span bracket */}
                <rect
                  x={xStart}
                  y={8}
                  width={Math.max(6, xEnd - xStart)}
                  height={padTop - 16}
                  fill="rgba(30, 41, 59, 0.4)"
                  stroke="rgba(71, 85, 105, 0.4)"
                  strokeWidth="1"
                  rx="3"
                />
                {/* Word boundary line */}
                <line
                  x1={xStart}
                  y1={padTop - 6}
                  x2={xStart}
                  y2={height - padBottom}
                  stroke="#334155"
                  strokeWidth="0.75"
                  strokeDasharray="2 3"
                  opacity="0.5"
                />
                {/* Word text */}
                <text
                  x={xCenter}
                  y={25}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="system-ui, sans-serif"
                >
                  {item.word}
                </text>
              </g>
            );
          })}

          {/* Grid lines and semitone labels (Y axis) */}
          {pitchTicks.map((tick) => {
            const y = pitchToY(tick.value);
            const isZero = tick.value === 0;

            return (
              <g key={`y-${tick.value}`}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={isZero ? '#64748b' : '#1e293b'}
                  strokeWidth={isZero ? '1.5' : '1'}
                  strokeDasharray={isZero ? 'none' : '3 3'}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fill={isZero ? '#f8fafc' : '#94a3b8'}
                  fontSize="10"
                  fontWeight={isZero ? '600' : 'normal'}
                  fontFamily="system-ui, sans-serif"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Time grid lines and labels (X axis) */}
          {timeTicks.map((tick) => {
            const x = timeToX(tick.value);
            if (x > width - padRight) return null;
            return (
              <g key={`x-${tick.value}`}>
                <line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={height - padBottom}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={height - padBottom + 15}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="10"
                  fontFamily="system-ui, sans-serif"
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Chart Axes */}
          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={height - padBottom}
            stroke="#475569"
            strokeWidth="1.25"
          />
          <line
            x1={padLeft}
            y1={height - padBottom}
            x2={width - padRight}
            y2={height - padBottom}
            stroke="#475569"
            strokeWidth="1.25"
          />

          {/* Model F0 Contour (Indigo) with unvoiced gaps preserved */}
          {modelPath && (
            <path
              d={modelPath}
              fill="none"
              stroke="#6366f1"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Learner F0 Contour (Emerald) with unvoiced gaps preserved */}
          {learnerPath && (
            <path
              d={learnerPath}
              fill="none"
              stroke="#10b981"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Playback Cursor Line */}
          {cursorX !== null && cursorX >= padLeft && cursorX <= width - padRight && (
            <line
              x1={cursorX}
              y1={padTop}
              x2={cursorX}
              y2={height - padBottom}
              stroke={playbackProgress?.type === 'model' ? '#818cf8' : '#34d399'}
              strokeWidth="2"
              strokeDasharray="2 2"
            />
          )}

          {/* Empty state overlay message if neither contour exists */}
          {!modelPath && !learnerPath && (
            <text
              x={width / 2}
              y={(height + padTop) / 2}
              textAnchor="middle"
              fill="#64748b"
              fontSize="13"
              fontFamily="system-ui, sans-serif"
            >
              Click &quot;Listen to Model&quot; or &quot;Record My Voice&quot; to view intonation contour
            </text>
          )}
        </svg>
      </div>

      {/* Axis Description & Help */}
      <div className="flex flex-wrap justify-between items-center text-[10.5px] text-slate-500 mt-1.5 px-1">
        <span>Vertical: Relative pitch in semitones (0 st = speaker median F0 baseline)</span>
        <span>Horizontal: Duration-aligned speech time (leading/trailing silence removed)</span>
      </div>
    </div>
  );
};

