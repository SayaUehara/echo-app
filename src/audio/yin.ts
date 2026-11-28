import { PitchPoint } from '../types';

export interface YinResult {
  pitchTrack: PitchPoint[];
  minPitch: number;
  maxPitch: number;
  medianPitch: number;
}

/**
 * In-place radix-2 Cooley-Tukey FFT for fast exact autocorrelation at any sample rate.
 */
function fft(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tmpRe = re[i];
      re[i] = re[j];
      re[j] = tmpRe;
      const tmpIm = im[i];
      im[i] = im[j];
      im[j] = tmpIm;
    }
  }

  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    const half = len >> 1;

    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const idx = i + j + half;
        const vRe = re[idx] * wRe - im[idx] * wIm;
        const vIm = re[idx] * wIm + im[idx] * wRe;

        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[idx] = uRe - vRe;
        im[idx] = uIm - vIm;

        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

interface PitchCandidate {
  freq: number; // 0 represents unvoiced
  strength: number;
}

/**
 * Praat-calibrated Fundamental Frequency (F0) Estimator (Boersma 1993, Filtered AC 2023)
 *
 * Implements Gaussian spectral low-pass pre-filtering (800 Hz, attenuation 0.03)
 * followed by Hann-windowed, window-corrected normalized autocorrelation
 * r_a(tau) = r_xw(tau) / r_w(tau) with multi-candidate Viterbi dynamic programming:
 * - Pitch range: 75 Hz – 450 Hz
 * - Analysis window: 3 / pitchFloor (40 ms Hann window at 75 Hz)
 * - Frame step: 10 ms (100 Hz)
 * - Spectral low-pass: 800 Hz Gaussian (attenuation 0.03)
 * - Voicing threshold: 0.50, silence threshold: 0.03
 * - Octave cost: 0.055, octave jump cost: 0.35, voiced/unvoiced cost: 0.14
 *
 * Unvoiced regions remain strictly `null` and missing segments are never interpolated.
 */
export function extractF0WithYin(
  channelData: Float32Array,
  sampleRate: number,
  options?: {
    frameSize?: number;
    hopSize?: number;
    threshold?: number;
    minF0?: number;
    maxF0?: number;
  }
): YinResult {
  const pitchFloor = options?.minF0 ?? 75;
  const pitchCeiling = options?.maxF0 ?? 450;
  const hopSize = options?.hopSize ?? Math.max(1, Math.round(sampleRate * 0.01));
  const timeStep = hopSize / sampleRate;

  // Praat Filtered AC acoustic parameters
  const silenceThreshold = 0.03;
  const voicingThreshold = 0.50;
  const octaveCost = 0.055;
  const lowpassCeilingHz = 800;
  const lowpassAttenuation = 0.03;
  const timeScale = 0.01 / Math.max(0.001, timeStep);
  const octaveJumpCost = 0.35 * timeScale;
  const voicedUnvoicedCost = 0.14 * timeScale;
  const maxCandidates = 15;

  // Hann window of 3 / pitchFloor (~40 ms at 75 Hz) concentrates energy around the frame center
  const defaultHalfWin = Math.floor(((3.0 / pitchFloor) * sampleRate) / 2);
  const halfWin = options?.frameSize ? Math.floor(options.frameSize / 2) : defaultHalfWin;
  const winLen = halfWin * 2 + 1;

  const totalSamples = channelData.length;
  if (totalSamples < winLen || sampleRate <= 0) {
    return {
      pitchTrack: [],
      minPitch: pitchFloor,
      maxPitch: pitchCeiling,
      medianPitch: (pitchFloor + pitchCeiling) / 2,
    };
  }

  const minTau = Math.max(2, Math.floor(sampleRate / pitchCeiling));
  const maxTau = Math.min(winLen - 2, Math.ceil(sampleRate / pitchFloor));
  if (minTau >= maxTau) {
    return {
      pitchTrack: [],
      minPitch: pitchFloor,
      maxPitch: pitchCeiling,
      medianPitch: (pitchFloor + pitchCeiling) / 2,
    };
  }

  // Global DC removal + Praat-style Gaussian spectral low-pass pre-filtering
  // Attenuates high-frequency formant/fricative energy (0.03 at 800 Hz) prior to autocorrelation
  let globalMean = 0;
  for (let i = 0; i < totalSamples; i++) {
    globalMean += channelData[i];
  }
  globalMean /= totalSamples;

  const padGuard = Math.ceil(sampleRate * 0.02);
  let nfftSig = 1;
  while (nfftSig < totalSamples + padGuard) {
    nfftSig <<= 1;
  }
  const sigRe = new Float64Array(nfftSig);
  const sigIm = new Float64Array(nfftSig);
  for (let i = 0; i < totalSamples; i++) {
    sigRe[i] = channelData[i] - globalMean;
  }
  fft(sigRe, sigIm, false);
  const lpAlpha = -Math.log(lowpassAttenuation);
  const binHz = sampleRate / nfftSig;
  for (let k = 0; k < nfftSig; k++) {
    const freq = (k <= nfftSig >> 1 ? k : nfftSig - k) * binHz;
    const ratio = freq / lowpassCeilingHz;
    const gain = Math.exp(-lpAlpha * ratio * ratio);
    sigRe[k] *= gain;
    sigIm[k] *= gain;
  }
  fft(sigRe, sigIm, true);

  const signal = new Float64Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    signal[i] = sigRe[i];
  }

  // Measure frame-level local peaks to obtain a click-resistant global peak (98th percentile)
  const halfLocalPeak = Math.floor((0.5 / pitchFloor) * sampleRate);
  const framePeaks: number[] = [];
  for (let center = halfWin; center + halfWin < totalSamples; center += hopSize) {
    const pStart = Math.max(0, center - halfLocalPeak);
    const pEnd = Math.min(totalSamples - 1, center + halfLocalPeak);
    let lp = 0;
    for (let i = pStart; i <= pEnd; i++) {
      const a = Math.abs(signal[i]);
      if (a > lp) lp = a;
    }
    framePeaks.push(lp);
  }

  if (framePeaks.length === 0) {
    return {
      pitchTrack: [],
      minPitch: pitchFloor,
      maxPitch: pitchCeiling,
      medianPitch: (pitchFloor + pitchCeiling) / 2,
    };
  }

  const sortedPeaks = [...framePeaks].sort((a, b) => a - b);
  const p98Idx = Math.min(sortedPeaks.length - 1, Math.floor(sortedPeaks.length * 0.98));
  const globalPeak = Math.max(sortedPeaks[p98Idx], sortedPeaks[sortedPeaks.length - 1] * 0.5);

  if (globalPeak < 1e-6) {
    return {
      pitchTrack: framePeaks.map((_, idx) => ({
        time: (halfWin + idx * hopSize) / sampleRate,
        f0: null,
      })),
      minPitch: pitchFloor,
      maxPitch: pitchCeiling,
      medianPitch: (pitchFloor + pitchCeiling) / 2,
    };
  }

  // FFT length must be >= winLen + maxTau + 2 for linear (non-circular) autocorrelation
  let nfft = 1;
  while (nfft < winLen + maxTau + 2) {
    nfft <<= 1;
  }

  // Precompute Hann window and its normalized autocorrelation r_w(tau)
  const hann = new Float64Array(winLen);
  for (let i = 0; i < winLen; i++) {
    hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (winLen - 1));
  }

  const wRe = new Float64Array(nfft);
  const wIm = new Float64Array(nfft);
  for (let i = 0; i < winLen; i++) {
    wRe[i] = hann[i];
  }
  fft(wRe, wIm, false);
  for (let i = 0; i < nfft; i++) {
    wRe[i] = wRe[i] * wRe[i] + wIm[i] * wIm[i];
    wIm[i] = 0;
  }
  fft(wRe, wIm, true);
  const rw0 = wRe[0];
  const rw = new Float64Array(maxTau + 2);
  for (let tau = 0; tau <= maxTau + 1; tau++) {
    rw[tau] = rw0 > 0 ? wRe[tau] / rw0 : 0;
  }

  const re = new Float64Array(nfft);
  const im = new Float64Array(nfft);
  const ra = new Float64Array(maxTau + 2);

  const frames: { time: number; candidates: PitchCandidate[] }[] = [];
  let frameIdx = 0;

  for (let center = halfWin; center + halfWin < totalSamples; center += hopSize) {
    const start = center - halfWin;
    const time = center / sampleRate;

    let localMean = 0;
    for (let i = 0; i < winLen; i++) {
      localMean += signal[start + i];
    }
    localMean /= winLen;

    const pStart = Math.max(0, center - halfLocalPeak);
    const pEnd = Math.min(totalSamples - 1, center + halfLocalPeak);
    let localPeak = 0;
    for (let i = pStart; i <= pEnd; i++) {
      const a = Math.abs(signal[i] - localMean);
      if (a > localPeak) localPeak = a;
    }

    re.fill(0);
    im.fill(0);
    let rxw0 = 0;
    for (let i = 0; i < winLen; i++) {
      const v = (signal[start + i] - localMean) * hann[i];
      re[i] = v;
      rxw0 += v * v;
    }

    // Boersma (1993) Eq. 25 unvoiced candidate strength
    const silenceRatio = localPeak / globalPeak;
    const unvoicedStrength =
      voicingThreshold +
      Math.max(0, 2 - silenceRatio / (silenceThreshold / (1 + voicingThreshold)));

    const cands: PitchCandidate[] = [{ freq: 0, strength: unvoicedStrength }];

    if (rxw0 > 1e-10 && silenceRatio >= silenceThreshold * 0.5) {
      fft(re, im, false);
      for (let i = 0; i < nfft; i++) {
        re[i] = re[i] * re[i] + im[i] * im[i];
        im[i] = 0;
      }
      fft(re, im, true);

      const norm0 = re[0];
      for (let tau = minTau - 1; tau <= maxTau + 1; tau++) {
        ra[tau] = rw[tau] > 0.05 && norm0 > 0 ? re[tau] / norm0 / rw[tau] : 0;
      }

      const voicedCands: PitchCandidate[] = [];
      for (let tau = minTau; tau <= maxTau; tau++) {
        if (ra[tau] > ra[tau - 1] && ra[tau] >= ra[tau + 1] && ra[tau] > 0) {
          // Parabolic interpolation around autocorrelation peak for sub-sample accuracy
          const y0 = ra[tau - 1];
          const y1 = ra[tau];
          const y2 = ra[tau + 1];
          const denom = 2 * (2 * y1 - y0 - y2);
          let trueTau = tau;
          let peakVal = y1;
          if (denom > 1e-9) {
            const delta = (y2 - y0) / denom;
            if (Math.abs(delta) <= 0.5) {
              trueTau = tau + delta;
              peakVal = y1 - 0.25 * (y0 - y2) * delta;
            }
          }

          const freq = sampleRate / trueTau;
          if (freq >= pitchFloor && freq <= pitchCeiling) {
            const rClamped = Math.min(1.0, peakVal);
            // Boersma (1993) Eq. 24: penalize subharmonics slightly relative to pitchCeiling
            const strength = rClamped - octaveCost * Math.log2(pitchCeiling / freq);
            voicedCands.push({ freq, strength });
          }
        }
      }

      voicedCands.sort((a, b) => b.strength - a.strength);
      for (let i = 0; i < Math.min(maxCandidates - 1, voicedCands.length); i++) {
        cands.push(voicedCands[i]);
      }
    }

    frames.push({ time, candidates: cands });
    frameIdx++;
  }

  // Viterbi dynamic programming for globally consistent pitch & voicing path
  const nFrames = frames.length;
  const dp: number[][] = new Array(nFrames);
  const back: number[][] = new Array(nFrames);

  dp[0] = frames[0].candidates.map((c) => c.strength);
  back[0] = frames[0].candidates.map(() => -1);

  for (let i = 1; i < nFrames; i++) {
    const prev = frames[i - 1].candidates;
    const curr = frames[i].candidates;
    const dpRow = new Array<number>(curr.length);
    const backRow = new Array<number>(curr.length);

    for (let c = 0; c < curr.length; c++) {
      const fc = curr[c].freq;
      let bestScore = -Infinity;
      let bestPrev = 0;

      for (let p = 0; p < prev.length; p++) {
        const fp = prev[p].freq;
        let transCost = 0;
        if ((fc === 0) !== (fp === 0)) {
          transCost = voicedUnvoicedCost;
        } else if (fc > 0 && fp > 0) {
          transCost = octaveJumpCost * Math.abs(Math.log2(fc / fp));
        }

        const score = dp[i - 1][p] - transCost;
        if (score > bestScore) {
          bestScore = score;
          bestPrev = p;
        }
      }

      dpRow[c] = bestScore + curr[c].strength;
      backRow[c] = bestPrev;
    }

    dp[i] = dpRow;
    back[i] = backRow;
  }

  let bestIdx = 0;
  let bestFinal = -Infinity;
  for (let c = 0; c < dp[nFrames - 1].length; c++) {
    if (dp[nFrames - 1][c] > bestFinal) {
      bestFinal = dp[nFrames - 1][c];
      bestIdx = c;
    }
  }

  const pitchTrack: PitchPoint[] = new Array(nFrames);
  for (let i = nFrames - 1; i >= 0; i--) {
    const f0 = frames[i].candidates[bestIdx].freq;
    pitchTrack[i] = {
      time: frames[i].time,
      f0: f0 > 0 ? f0 : null,
    };
    bestIdx = back[i][bestIdx];
  }

  // Light 3-point median filter strictly on interior frames of contiguous voiced segments (>= 3 frames)
  // to suppress single-frame micro-glitches without removing short voiced segments or bridging gaps
  let segStart = -1;
  for (let i = 0; i <= pitchTrack.length; i++) {
    const isVoiced = i < pitchTrack.length && pitchTrack[i].f0 !== null;
    if (isVoiced && segStart === -1) {
      segStart = i;
    } else if (!isVoiced && segStart !== -1) {
      const segEnd = i - 1;
      const segLen = segEnd - segStart + 1;
      if (segLen >= 3) {
        const original = pitchTrack.slice(segStart, segEnd + 1).map((p) => p.f0 as number);
        for (let j = 1; j < segLen - 1; j++) {
          const trio = [original[j - 1], original[j], original[j + 1]].sort((a, b) => a - b);
          pitchTrack[segStart + j].f0 = trio[1];
        }
      }
      segStart = -1;
    }
  }

  const voicedPitches = pitchTrack
    .map((p) => p.f0)
    .filter((f0): f0 is number => f0 !== null)
    .sort((a, b) => a - b);

  const minPitch = voicedPitches.length > 0 ? voicedPitches[0] : pitchFloor;
  const maxPitch =
    voicedPitches.length > 0 ? voicedPitches[voicedPitches.length - 1] : pitchCeiling;
  const medianPitch =
    voicedPitches.length > 0
      ? voicedPitches[Math.floor(voicedPitches.length / 2)]
      : (pitchFloor + pitchCeiling) / 2;

  return {
    pitchTrack,
    minPitch,
    maxPitch,
    medianPitch,
  };
}
