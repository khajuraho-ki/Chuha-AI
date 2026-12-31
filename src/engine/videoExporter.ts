import type { AnimationScene, AspectRatio } from '../types/animation';
import { buildMasterAudioForScene } from './audioMaster';
import { isAndroidNativeApp, isMobileViewportOrDevice } from './nativeBridge';
import { renderSceneFrame } from './renderer2d';
import { getTotalSceneDuration } from './storyboard';

export interface ExportResult {
  blob: Blob;
  url: string;
  extension: string;
  mimeType: string;
  width: number;
  height: number;
  duration: number;
  hasAudio: boolean;
}

export function getResolutionForAspectRatio(aspectRatio: AspectRatio): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: 720, height: 1280 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '16:9':
    default:
      return { width: 1280, height: 720 };
  }
}

function pickSupportedMimeType(withAudio: boolean): { mimeType: string; extension: string } {
  const candidates = withAudio
    ? [
        { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
        { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
        { mimeType: 'video/webm', extension: 'webm' },
        { mimeType: 'video/mp4', extension: 'mp4' },
      ]
    : [
        { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
        { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
        { mimeType: 'video/webm', extension: 'webm' },
        { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
        { mimeType: 'video/mp4', extension: 'mp4' },
      ];

  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export async function exportSceneToVideo(
  scene: AnimationScene,
  onProgress: (percent: number) => void,
  signal?: AbortSignal
): Promise<ExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser.');
  }

  onProgress(2);
  const masterAudio = await buildMasterAudioForScene(scene);
  if (signal?.aborted) {
    throw new Error('Export cancelled.');
  }

  const voiceAudioBuffer: AudioBuffer | null = masterAudio ? masterAudio.buffer : null;
  const totalSceneDuration = Math.max(0.5, getTotalSceneDuration(scene));
  const exportDuration = voiceAudioBuffer
    ? Math.max(totalSceneDuration, Math.round(voiceAudioBuffer.duration * 10) / 10)
    : totalSceneDuration;

  const isMobile = isAndroidNativeApp() || isMobileViewportOrDevice();
  const { width, height } = getResolutionForAspectRatio(scene.aspectRatio);
  const exportFps = isMobile ? Math.min(scene.fps || 30, 30) : Math.min(scene.fps || 30, 60);
  const videoBitrate = isMobile ? 3_500_000 : 5_500_000;
  const hasAudio = Boolean(voiceAudioBuffer);
  const { mimeType, extension } = pickSupportedMimeType(hasAudio);

  let audioCtx: AudioContext | null = null;
  if (voiceAudioBuffer) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
  }

  if (signal?.aborted) {
    await audioCtx?.close().catch(() => {});
    throw new Error('Export cancelled.');
  }

  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      audioCtx?.close().catch(() => {});
      reject(new Error('Unable to initialize offscreen 2D canvas.'));
      return;
    }

    renderSceneFrame(ctx, scene, 0, width, height, null);

    const canvasStream = canvas.captureStream(exportFps);
    const videoTrack = canvasStream.getVideoTracks()[0] as
      | (MediaStreamTrack & { requestFrame?: () => void })
      | undefined;
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    let audioSource: AudioBufferSourceNode | null = null;
    if (voiceAudioBuffer && audioCtx) {
      const dest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = voiceAudioBuffer;
      audioSource.connect(dest);
      dest.stream.getAudioTracks().forEach((track) => combinedTracks.push(track));
    }

    const stream = new MediaStream(combinedTracks);
    const chunks: BlobPart[] = [];

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: videoBitrate,
        ...(hasAudio ? { audioBitsPerSecond: 128_000 } : {}),
      });
    } catch {
      try {
        recorder = new MediaRecorder(stream, { mimeType });
      } catch {
        recorder = new MediaRecorder(stream);
      }
    }

    let rafId = 0;
    let stopTimerId = 0;
    let settled = false;
    let finishing = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stopTimerId) window.clearTimeout(stopTimerId);
      try {
        audioSource?.stop();
      } catch {
        // Ignore if already stopped
      }
      audioCtx?.close().catch(() => {});
      stream.getTracks().forEach((t) => t.stop());
      canvasStream.getTracks().forEach((t) => t.stop());
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          if (!settled) {
            settled = true;
            cleanup();
            if (recorder.state !== 'inactive') {
              try {
                recorder.stop();
              } catch {
                // Ignore
              }
            }
            reject(new Error('Export cancelled.'));
          }
        },
        { once: true }
      );
    }

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    recorder.onerror = () => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Video encoding encountered an error.'));
      }
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const effectiveMime = recorder.mimeType || mimeType;
      const blob = new Blob(chunks, { type: effectiveMime });
      if (blob.size === 0) {
        reject(new Error('Recorded video was empty. Please try again.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      onProgress(100);
      resolve({
        blob,
        url,
        extension: effectiveMime.includes('mp4') ? 'mp4' : extension,
        mimeType: effectiveMime,
        width,
        height,
        duration: exportDuration,
        hasAudio,
      });
    };

    // Use a larger timeslice on mobile to avoid overwhelming the WebView IPC / MediaCodec buffer
    recorder.start(isMobile ? 250 : 150);
    audioSource?.start(0);

    const durationMs = exportDuration * 1000;
    const minFrameMs = 1000 / exportFps;
    let renderedElapsedMs = 0;
    let lastNow = performance.now();
    let lastDrawNow = lastNow - minFrameMs;

    const finishRecording = () => {
      if (finishing || settled) return;
      finishing = true;
      // Draw the exact final frame and push it through the encoder before flushing
      renderSceneFrame(ctx, scene, 1, width, height, null);
      try {
        videoTrack?.requestFrame?.();
      } catch {
        // Optional API
      }
      onProgress(99);

      // Give MediaRecorder time to encode final frames + tail audio before closing
      stopTimerId = window.setTimeout(() => {
        if (settled) return;
        try {
          if (recorder.state === 'recording' && typeof recorder.requestData === 'function') {
            recorder.requestData();
          }
        } catch {
          // Ignore if unsupported
        }
        stopTimerId = window.setTimeout(() => {
          if (!settled && recorder.state !== 'inactive') {
            try {
              recorder.stop();
            } catch {
              settled = true;
              cleanup();
              reject(new Error('Unable to finalize recorded video.'));
            }
          }
        }, isMobile ? 350 : 220);
      }, isMobile ? 350 : 200);
    };

    const tick = (now: number) => {
      if (settled || finishing) return;

      // Clamp frame delta so brief pauses (incoming notification, ad overlay, GC spike)
      // never fast-forward the recording clock and truncate the video!
      const rawDelta = Math.max(0, now - lastNow);
      lastNow = now;
      const clampedDelta = document.hidden ? 0 : Math.min(rawDelta, 120);
      renderedElapsedMs += clampedDelta;

      const normalized = Math.min(1, renderedElapsedMs / durationMs);

      if (now - lastDrawNow >= minFrameMs * 0.85 || normalized >= 1) {
        lastDrawNow = now;
        renderSceneFrame(ctx, scene, normalized, width, height, null);
        try {
          videoTrack?.requestFrame?.();
        } catch {
          // Optional API
        }
        onProgress(Math.min(98, Math.max(hasAudio ? 5 : 2, Math.round(normalized * 98))));
      }

      if (normalized >= 1) {
        finishRecording();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
