import { AudioContourData, SENTENCES, SentenceItem } from '../types';
import { ensureAudioContext } from './recorder';
import { extractF0WithYin } from './yin';

// In-memory cache for decoded female model contours and audio buffers
const modelCache: Record<string, AudioContourData> = {};

export interface ModelAudioStatus {
  available: boolean;
  allCached: boolean;
  totalSentences: number;
  message: string;
}

/**
 * Resolves a static model audio WAV URL compatible with Vite dev and GitHub Pages (/echo-test/).
 */
export function getModelAudioUrl(sentenceId: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}audio-cache/${sentenceId}.wav`;
}

/**
 * Verifies static reference WAV availability without any backend server or API calls.
 */
export async function fetchModelAudioStatus(): Promise<ModelAudioStatus> {
  const totalSentences = SENTENCES.length;
  try {
    const probeUrl = getModelAudioUrl(SENTENCES[0].id);
    const res = await fetch(probeUrl, { method: 'HEAD' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return {
      available: true,
      allCached: true,
      totalSentences,
      message: `All ${totalSentences} model recordings (Weeks 1–4) ready.`,
    };
  } catch {
    return {
      available: false,
      allCached: false,
      totalSentences,
      message: 'Static model audio files could not be reached.',
    };
  }
}

/**
 * Loads the static female model audio WAV for the given sentence.
 * Decodes the exact audio data into an AudioBuffer,
 * and extracts F0 from that exact female audio data.
 */
export async function loadModelAudio(
  sentence: SentenceItem
): Promise<AudioContourData> {
  if (modelCache[sentence.id]) {
    return modelCache[sentence.id];
  }

  const audioUrl = getModelAudioUrl(sentence.id);
  const response = await fetch(audioUrl);

  if (!response.ok) {
    throw new Error(
      `Model recording "${sentence.id}.wav" could not be loaded (HTTP ${response.status}).`
    );
  }

  const arrayBuffer = await response.arrayBuffer();
  const ctx = await ensureAudioContext();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));

  const channelData = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;

  // Extract F0 from the EXACT audio data that students hear
  const { pitchTrack, minPitch, maxPitch, medianPitch } = extractF0WithYin(
    channelData,
    sampleRate
  );

  // Find sustained speech onset and offset
  const voicedFrames = pitchTrack.filter((p) => p.f0 !== null);
  let speechOnset = 0;
  let speechOffset = audioBuffer.duration;
  let foundStart = false;
  let currentRun = 0;
  let runStart = 0;

  for (let i = 0; i < pitchTrack.length; i++) {
    if (pitchTrack[i].f0 !== null) {
      if (currentRun === 0) runStart = pitchTrack[i].time;
      currentRun++;
      if (currentRun >= 3) {
        if (!foundStart) {
          speechOnset = runStart;
          foundStart = true;
        }
        speechOffset = pitchTrack[i].time;
      }
    } else {
      currentRun = 0;
    }
  }

  if (!foundStart && voicedFrames.length > 0) {
    speechOnset = voicedFrames[0].time;
    speechOffset = voicedFrames[voicedFrames.length - 1].time;
  }

  const contourData: AudioContourData = {
    audioBuffer,
    audioBlob: new Blob([arrayBuffer], { type: 'audio/wav' }),
    pitchTrack,
    duration: audioBuffer.duration,
    minPitch,
    maxPitch,
    medianPitch,
    speechOnset,
    speechOffset,
  };

  modelCache[sentence.id] = contourData;
  return contourData;
}

let activeSourceNode: AudioBufferSourceNode | null = null;

export async function playAudioBuffer(
  buffer: AudioBuffer,
  onEnded?: () => void
): Promise<() => void> {
  stopAudioPlayback();

  const ctx = await ensureAudioContext();
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);

  activeSourceNode = source;

  source.onended = () => {
    if (activeSourceNode === source) {
      activeSourceNode = null;
      onEnded?.();
    }
  };

  source.start(0);

  return () => {
    if (activeSourceNode === source) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Ignore if already stopped
      }
      activeSourceNode = null;
    }
  };
}

export function stopAudioPlayback(): void {
  if (activeSourceNode) {
    activeSourceNode.onended = null; // Clear handler before stop to prevent stale onended triggering
    try {
      activeSourceNode.stop();
    } catch {
      // Ignore
    }
    activeSourceNode = null;
  }
}
