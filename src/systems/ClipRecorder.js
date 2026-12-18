import { audioSynth } from './AudioSynth.js';

const MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm'
];

export function selectRecorderMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  if (typeof MediaRecorder.isTypeSupported !== 'function') return 'video/webm';
  for (const mime of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function isClipRecordingSupported(canvas) {
  if (typeof MediaRecorder === 'undefined') return false;
  if (!canvas || typeof canvas.captureStream !== 'function') return false;
  return selectRecorderMimeType().length > 0;
}

/**
 * Records the live Phaser game canvas plus the Web Audio master capture bus
 * into a downloadable .webm clip.
 */
export class ClipRecorder {
  constructor() {
    this.recorder = null;
    this.chunks = [];
    this.stream = null;
    this.autoStopTimer = null;
    this.isRecording = false;
  }

  start(canvas, { filename = 'echo-saga-clip.webm', maxDurationMs = 15000, onComplete = null } = {}) {
    if (this.isRecording || !isClipRecordingSupported(canvas)) {
      return false;
    }

    try {
      const videoStream = canvas.captureStream(30);
      const tracks = [...videoStream.getVideoTracks()];

      const captureNode = audioSynth.getCaptureNode();
      if (captureNode && captureNode.stream) {
        const audioTracks = captureNode.stream.getAudioTracks();
        for (let i = 0; i < audioTracks.length; i++) {
          tracks.push(audioTracks[i]);
        }
      }

      const combined = new MediaStream(tracks);
      const mimeType = selectRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(combined, { mimeType, videoBitsPerSecond: 2_500_000 })
        : new MediaRecorder(combined);

      this.recorder = recorder;
      this.stream = combined;
      this.chunks = [];
      this.isRecording = true;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const chunks = this.chunks.slice();
        this.chunks.length = 0;
        this.isRecording = false;
        this._cleanupStreams();

        let saved = false;
        if (chunks.length > 0 && typeof document !== 'undefined') {
          try {
            const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1500);
            saved = true;
          } catch {
            saved = false;
          }
        }
        if (typeof onComplete === 'function') {
          onComplete(saved);
        }
      };

      recorder.onerror = () => {
        this.stop();
        if (typeof onComplete === 'function') {
          onComplete(false);
        }
      };

      recorder.start(250);
      this.autoStopTimer = setTimeout(() => {
        this.stop();
      }, Math.min(20000, Math.max(2000, maxDurationMs)));
      return true;
    } catch {
      this._cleanupStreams();
      this.isRecording = false;
      return false;
    }
  }

  stop() {
    if (this.autoStopTimer) {
      clearTimeout(this.autoStopTimer);
      this.autoStopTimer = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        this.isRecording = false;
        this._cleanupStreams();
      }
    } else {
      this.isRecording = false;
      this._cleanupStreams();
    }
  }

  _cleanupStreams() {
    if (this.stream) {
      const tracks = this.stream.getTracks();
      for (let i = 0; i < tracks.length; i++) {
        // Do not stop shared Web Audio destination track permanently if reused, only canvas capture video track
        if (tracks[i].kind === 'video') {
          tracks[i].stop();
        }
      }
      this.stream = null;
    }
  }

  destroy() {
    this.stop();
    this.recorder = null;
  }
}
