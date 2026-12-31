import { Capacitor, registerPlugin } from '@capacitor/core';

export interface NativeVideoDownloadPlugin {
  begin(options: { fileName: string; mimeType: string; expectedBytes: number }): Promise<{ started: boolean }>;
  writeChunk(options: { base64: string }): Promise<{ bytesWritten: number }>;
  finish(): Promise<{ uri: string; fileName: string; bytesWritten: number }>;
  cancel(): Promise<void>;
}

export interface NativeTtsVoice {
  name: string;
  lang: string;
  voiceURI: string;
  requiresNetwork?: boolean;
}

export interface NativeTtsSpeakResult {
  completed?: boolean;
  stopped?: boolean;
  usedLang?: string;
  warning?: string;
}

export interface NativeTtsPlugin {
  getVoices(): Promise<{ voices: NativeTtsVoice[]; ready: boolean; engine?: string }>;
  speak(options: {
    text: string;
    lang: string;
    pitch: number;
    rate: number;
    volume?: number;
    voiceName?: string;
  }): Promise<NativeTtsSpeakResult>;
  stop(): Promise<void>;
  synthesizeToFile(options: {
    text: string;
    lang: string;
    pitch: number;
    rate: number;
    voiceName?: string;
  }): Promise<{ fileId: string; totalBytes: number; mimeType: string; usedLang?: string; warning?: string }>;
  readSynthChunk(options: {
    fileId: string;
    offset: number;
    length: number;
  }): Promise<{ base64: string; bytesRead: number; done: boolean }>;
  closeSynthFile(options: { fileId: string }): Promise<void>;
}

export const NativeDownload = registerPlugin<NativeVideoDownloadPlugin>('ChuhaVideoDownload');
export const NativeTts = registerPlugin<NativeTtsPlugin>('ChuhaTextToSpeech');

export function isAndroidNativeApp(): boolean {
  try {
    return Capacitor.getPlatform() === 'android' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isMobileViewportOrDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (typeof window !== 'undefined' && window.innerWidth < 900);
}

function uint8ToBase64(bytes: Uint8Array): string {
  // Convert in small slices to avoid call-stack limits on mobile WebView
  const sliceSize = 0x4000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const sub = bytes.subarray(i, Math.min(i + sliceSize, bytes.length));
    parts.push(String.fromCharCode(...sub));
  }
  return btoa(parts.join(''));
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export interface SaveFileResult {
  savedNative: boolean;
  fileName: string;
  bytesWritten: number;
  uri?: string;
}

/**
 * Reliable cross-platform file saver:
 * - On Android native APK: streams chunks through ChuhaVideoDownload into Downloads/Chuha AI/
 * - On web/mobile browser: uses a safe anchor download with generous revoke delay so mobile Chrome never aborts mid-save
 */
export async function saveBlobToDevice(
  blob: Blob,
  fileName: string,
  mimeType?: string,
  onProgress?: (percent: number) => void
): Promise<SaveFileResult> {
  const safeName = fileName
    .replace(/[\\/:*?"<>|\u0000-\u001F]/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 120) || `chuha-ai-${Date.now()}`;
  const effectiveMime = mimeType || blob.type || 'application/octet-stream';

  if (isAndroidNativeApp()) {
    const arrayBuffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.byteLength === 0) {
      throw new Error('File is empty and cannot be saved.');
    }

    onProgress?.(2);
    await NativeDownload.begin({
      fileName: safeName,
      mimeType: effectiveMime,
      expectedBytes: bytes.byteLength,
    });

    // 96 KB is divisible by 3 (no base64 padding mid-stream) and stays well within Capacitor bridge limits
    const chunkSize = 96 * 1024;
    try {
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        const end = Math.min(offset + chunkSize, bytes.length);
        const chunk = bytes.subarray(offset, end);
        const b64 = uint8ToBase64(chunk);
        await NativeDownload.writeChunk({ base64: b64 });
        onProgress?.(Math.min(98, Math.round((end / bytes.length) * 100)));
      }
      const saved = await NativeDownload.finish();
      if (saved.bytesWritten !== bytes.byteLength) {
        throw new Error(`Incomplete save: ${saved.bytesWritten}/${bytes.byteLength} bytes written.`);
      }
      onProgress?.(100);
      return {
        savedNative: true,
        fileName: saved.fileName,
        bytesWritten: saved.bytesWritten,
        uri: saved.uri,
      };
    } catch (err) {
      await NativeDownload.cancel().catch(() => {});
      throw err;
    }
  }

  // Mobile & desktop browser download
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  // Keep link & blob URL alive long enough for mobile browsers to stream large video files
  setTimeout(() => {
    try {
      document.body.removeChild(link);
    } catch {
      // Already removed
    }
  }, 1500);
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Already revoked
    }
  }, 60_000);

  onProgress?.(100);
  return {
    savedNative: false,
    fileName: safeName,
    bytesWritten: blob.size,
  };
}

/**
 * Synthesize text to a WAV Blob directly on Android device using the native TTS engine.
 */
export async function synthesizeNativeTtsToWavBlob(options: {
  text: string;
  lang: string;
  pitch: number;
  rate: number;
  voiceName?: string;
}): Promise<{ blob: Blob; usedLang?: string; warning?: string }> {
  const synth = await NativeTts.synthesizeToFile(options);
  const chunkSize = 128 * 1024;
  const parts: Uint8Array[] = [];
  let offset = 0;

  try {
    while (offset < synth.totalBytes) {
      const chunk = await NativeTts.readSynthChunk({
        fileId: synth.fileId,
        offset,
        length: chunkSize,
      });
      if (chunk.bytesRead <= 0 || !chunk.base64) break;
      const decoded = base64ToUint8(chunk.base64);
      parts.push(decoded);
      offset += chunk.bytesRead;
      if (chunk.done) break;
    }
  } finally {
    await NativeTts.closeSynthFile({ fileId: synth.fileId }).catch(() => {});
  }

  if (parts.length === 0) {
    throw new Error('Could not read synthesized voice audio.');
  }

  const total = parts.reduce((sum, p) => sum + p.byteLength, 0);
  const merged = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) {
    merged.set(p, pos);
    pos += p.byteLength;
  }

  return {
    blob: new Blob([merged], { type: synth.mimeType || 'audio/wav' }),
    usedLang: synth.usedLang,
    warning: synth.warning,
  };
}
