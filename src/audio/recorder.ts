import { AudioContourData } from '../types';
import { extractF0WithYin } from './yin';

let sharedAudioContext: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioContext = new AudioContextClass();
  }
  return sharedAudioContext;
}

/**
 * Ensures that the AudioContext exists and is in the 'running' state.
 * If the context was suspended (e.g. by browser hardware switching when microphone stops),
 * this asynchronously awaits resume(), and if in an unrecoverable state, creates a clean fresh instance.
 */
export async function ensureAudioContext(): Promise<AudioContext> {
  let ctx = getAudioContext();

  if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
    try {
      await ctx.resume();
    } catch (e) {
      console.warn('Could not resume AudioContext, creating fresh instance:', e);
    }
  }

  // If still not running or closed/interrupted, recreate fresh instance
  if (ctx.state !== 'running') {
    try {
      await ctx.close().catch(() => {});
    } catch {}
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedAudioContext = new AudioContextClass();
    ctx = sharedAudioContext;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (e) {
        console.warn('Could not resume recreated AudioContext:', e);
      }
    }
  }
  return ctx;
}

export type RecorderState = 'inactive' | 'requesting' | 'recording' | 'processing';

export class LearnerAudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private stateInternal: RecorderState = 'inactive';
  private timerId: number | null = null;
  private animFrameId: number | null = null;
  private startTime = 0;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private analyserNode: AnalyserNode | null = null;

  private isPrepared = false;

  public get state(): RecorderState {
    return this.stateInternal;
  }

  public get isRecording(): boolean {
    return this.stateInternal === 'recording';
  }

  /**
   * Initializes microphone access, verifies audio tracks, and sets up
   * the live audio analyser during the preparation window.
   */
  public async prepare(callbacks?: {
    onMicLevel?: (level: number) => void;
  }): Promise<void> {
    // If already recording or processing, do not re-prepare
    if (this.stateInternal === 'recording' || this.stateInternal === 'processing') {
      return;
    }

    // Clean up any lingering stream or recorder from previous recording
    this.cancel();

    this.stateInternal = 'requesting';
    this.audioChunks = [];
    this.isPrepared = false;

    // Ensure AudioContext is ready before recording
    const ctx = await ensureAudioContext().catch(() => getAudioContext());

    // Acquire microphone with macOS Safari and mobile compatible audio constraints
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          autoGainControl: true,
          noiseSuppression: false,
        },
      });
    } catch {
      // Fallback to basic audio constraints if specific constraints fail
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    const audioTracks = this.stream.getAudioTracks();
    if (!audioTracks || audioTracks.length === 0) {
      this.stateInternal = 'inactive';
      throw new Error('NO_MIC_TRACKS');
    }

    // Set up real-time audio level analyser so the user can verify sound is being picked up
    try {
      this.sourceNode = ctx.createMediaStreamSource(this.stream);
      this.analyserNode = ctx.createAnalyser();
      this.analyserNode.fftSize = 256;
      this.analyserNode.smoothingTimeConstant = 0.3;
      this.sourceNode.connect(this.analyserNode);

      const dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);

      const pollLevel = () => {
        if (this.stateInternal !== 'recording' && this.stateInternal !== 'requesting') {
          return;
        }
        if (this.analyserNode) {
          this.analyserNode.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const avg = sum / dataArray.length;
          // Perceptual scaling: 0.0 to 1.0
          const level = Math.min(1.0, Math.pow(avg / 120, 1.25));
          callbacks?.onMicLevel?.(level);
        }
        this.animFrameId = requestAnimationFrame(pollLevel);
      };
      this.animFrameId = requestAnimationFrame(pollLevel);
    } catch (e) {
      console.warn('Could not connect live audio analyser:', e);
    }

    // Determine supported MIME type (Safari requires audio/mp4, Chromium prefers audio/webm)
    let mimeType: string | undefined = undefined;
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported) {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      } else if (MediaRecorder.isTypeSupported('audio/webm')) {
        mimeType = 'audio/webm';
      }
    }

    this.mediaRecorder = mimeType
      ? new MediaRecorder(this.stream, { mimeType })
      : new MediaRecorder(this.stream);

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };

    this.isPrepared = true;
  }

  /**
   * Starts active audio capture after the preparation countdown has finished.
   * Resolves only when MediaRecorder has officially started capturing.
   */
  public async startCapture(callbacks?: {
    onRecordingStarted?: () => void;
    onProgress?: (elapsedSec: number) => void;
  }): Promise<void> {
    if (!this.mediaRecorder || !this.isPrepared) {
      throw new Error('Recorder is not prepared');
    }

    return new Promise<void>((resolve, reject) => {
      const mr = this.mediaRecorder!;

      mr.onerror = (e) => {
        this.stateInternal = 'inactive';
        reject(e);
      };

      mr.onstart = () => {
        this.stateInternal = 'recording';
        this.startTime = performance.now();
        callbacks?.onRecordingStarted?.();

        if (this.timerId) clearInterval(this.timerId);
        this.timerId = window.setInterval(() => {
          const elapsed = (performance.now() - this.startTime) / 1000;
          callbacks?.onProgress?.(elapsed);
        }, 100);

        resolve();
      };

      // Start recording WITHOUT timeslice to avoid container corruption on Safari
      mr.start();
    });
  }

  public async start(callbacks?: {
    onRecordingStarted?: () => void;
    onProgress?: (elapsedSec: number) => void;
    onMicLevel?: (level: number) => void;
  }): Promise<void> {
    await this.prepare({ onMicLevel: callbacks?.onMicLevel });
    await this.startCapture({
      onRecordingStarted: callbacks?.onRecordingStarted,
      onProgress: callbacks?.onProgress,
    });
  }

  public async stop(): Promise<AudioContourData> {
    if (!this.mediaRecorder || this.stateInternal !== 'recording') {
      throw new Error('Recorder is not actively recording');
    }

    this.stateInternal = 'processing';
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    return new Promise((resolve, reject) => {
      const recorder = this.mediaRecorder!;

      recorder.onstop = async () => {
        try {
          this.stateInternal = 'inactive';
          this.isPrepared = false;

          // Clean up analyser and mic stream tracks immediately
          if (this.sourceNode) {
            try {
              this.sourceNode.disconnect();
            } catch {}
            this.sourceNode = null;
          }
          this.analyserNode = null;

          if (this.stream) {
            this.stream.getTracks().forEach((track) => track.stop());
            this.stream = null;
          }

          if (this.audioChunks.length === 0) {
            throw new Error('NO_AUDIBLE_SPEECH');
          }

          const blob = new Blob(this.audioChunks, {
            type: recorder.mimeType || 'audio/webm',
          });

          if (blob.size < 500) {
            throw new Error('NO_AUDIBLE_SPEECH');
          }

          const arrayBuffer = await blob.arrayBuffer();
          const ctx = await ensureAudioContext();
          const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));

          const channelData = audioBuffer.getChannelData(0);
          const sampleRate = audioBuffer.sampleRate;

          // Check that the recording contains audible speech rather than dead silence
          let peak = 0;
          let sumSq = 0;
          for (let i = 0; i < channelData.length; i++) {
            const abs = Math.abs(channelData[i]);
            if (abs > peak) peak = abs;
            sumSq += abs * abs;
          }
          const rms = Math.sqrt(sumSq / channelData.length);

          // If the audio signal has virtually no amplitude, report silent audio
          if (peak < 0.012 || rms < 0.001) {
            throw new Error('NO_AUDIBLE_SPEECH');
          }

          // Extract real acoustic F0 fundamental frequency using improved YIN
          const { pitchTrack, minPitch, maxPitch, medianPitch } = extractF0WithYin(
            channelData,
            sampleRate
          );

          // Find speech onset and offset using sustained voiced runs (>= 3 frames / 30ms)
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

          // Pre-warm audio playback context for instant playback
          await ensureAudioContext().catch(() => {});

          resolve({
            audioBuffer,
            audioBlob: blob,
            pitchTrack,
            duration: audioBuffer.duration,
            minPitch,
            maxPitch,
            medianPitch,
            speechOnset,
            speechOffset,
          });
        } catch (err) {
          this.stateInternal = 'inactive';
          reject(err);
        }
      };

      try {
        recorder.stop();
      } catch (err) {
        this.stateInternal = 'inactive';
        reject(err);
      }
    });
  }

  public cancel(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }
    this.analyserNode = null;

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {}
    }
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    this.stateInternal = 'inactive';
    this.isPrepared = false;
    this.audioChunks = [];
  }
}
