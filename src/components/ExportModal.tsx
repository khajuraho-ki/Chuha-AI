import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X } from 'lucide-react';
import type { AnimationScene } from '../types/animation';
import { saveBlobToDevice } from '../engine/nativeBridge';
import { getSceneShots, getTotalSceneDuration } from '../engine/storyboard';
import { exportSceneToVideo, type ExportResult } from '../engine/videoExporter';

interface ExportModalProps {
  scene: AnimationScene;
  isOpen: boolean;
  onClose: () => void;
  onDownloadComplete?: () => void;
}

export function ExportModal({ scene, isOpen, onClose, onDownloadComplete }: ExportModalProps) {
  const [progress, setProgress] = useState(0);
  const [saveProgress, setSaveProgress] = useState(0);
  const [status, setStatus] = useState<'rendering' | 'ready' | 'error'>('rendering');
  const [errorMsg, setErrorMsg] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [result, setResult] = useState<ExportResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sceneSnapshotRef = useRef<AnimationScene>(scene);
  const fileStampRef = useRef<number>(Date.now());

  if (!isOpen) {
    sceneSnapshotRef.current = scene;
  }

  useEffect(() => {
    if (!isOpen) return;

    const targetScene = sceneSnapshotRef.current;
    fileStampRef.current = Date.now();
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);
    setSaveProgress(0);
    setStatus('rendering');
    setErrorMsg('');
    setSaveSuccess('');
    setSaveError('');
    setDownloading(false);
    setResult((prev) => {
      if (prev?.url) {
        const oldUrl = prev.url;
        setTimeout(() => URL.revokeObjectURL(oldUrl), 5000);
      }
      return null;
    });

    exportSceneToVideo(targetScene, (pct) => setProgress(pct), controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setResult(res);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to render video.');
      });

    return () => {
      controller.abort();
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (result?.url) {
        const oldUrl = result.url;
        // Delay revocation so mobile browsers finish reading the Blob stream
        setTimeout(() => URL.revokeObjectURL(oldUrl), 60_000);
      }
    };
  }, [result]);

  const activeScene = isOpen ? sceneSnapshotRef.current : scene;
  const totalMovieDur = getTotalSceneDuration(activeScene);
  const shotCount = getSceneShots(activeScene).length;
  const safeSlug =
    activeScene.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'animation';
  const fileName = `chuha-ai-${safeSlug}-${fileStampRef.current}.${result?.extension || 'webm'}`;
  const fileSizeMb = result ? (result.blob.size / (1024 * 1024)).toFixed(2) : '0.00';

  const handleDownload = async () => {
    if (!result || downloading) return;
    setDownloading(true);
    setSaveProgress(0);
    setSaveError('');
    setSaveSuccess('');
    try {
      const mimeType = result.extension === 'mp4' ? 'video/mp4' : 'video/webm';
      const saved = await saveBlobToDevice(result.blob, fileName, mimeType, (pct) => {
        setSaveProgress(pct);
      });
      const sizeMb = (saved.bytesWritten / (1024 * 1024)).toFixed(2);
      setSaveSuccess(
        saved.savedNative
          ? `Poora video save ho gaya: Downloads/Chuha AI/${saved.fileName} (${sizeMb} MB)`
          : `Video download shuru ho gaya: ${saved.fileName} (${sizeMb} MB)`
      );
      onDownloadComplete?.();
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : 'Video download failed. Please try again.'
      );
    } finally {
      setDownloading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-white/10 bg-[#13161F] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Film className="h-5 w-5 text-[#FF5A36]" />
            <h2 className="font-display text-base font-semibold text-white">
              Export 2D Video
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {status === 'rendering' && (
            <div className="flex flex-col items-center py-8 text-center">
              <Loader2 className="mb-4 h-9 w-9 animate-spin text-[#FF5A36]" />
              <p className="font-display text-base font-medium text-white">
                Rendering {totalMovieDur}s {shotCount > 1 ? `(${shotCount}-Shot Story)` : 'Animation'}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Please keep this screen open while mixing voice, music &amp; video ({activeScene.aspectRatio})
              </p>

              <div className="mt-6 w-full max-w-sm">
                <div className="mb-2 flex justify-between text-xs text-slate-400 font-mono-tabular">
                  <span>Encoding full video</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#FF5A36] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="py-6 text-center">
              <p className="text-sm font-medium text-rose-400">{errorMsg}</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
              >
                Close
              </button>
            </div>
          )}

          {status === 'ready' && result && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="font-medium">
                    {result.hasAudio ? 'Video + Full Audio Mix ready' : 'Video ready to download'}
                  </span>
                </div>
                <span className="font-mono-tabular">
                  {result.width}x{result.height} · {result.duration}s · {fileSizeMb} MB ·{' '}
                  {result.extension.toUpperCase()}
                </span>
              </div>

              <div className="overflow-hidden rounded-lg border border-white/10 bg-black">
                <video
                  src={result.url}
                  controls
                  playsInline
                  preload="metadata"
                  className="mx-auto max-h-72 w-full object-contain"
                />
              </div>

              {downloading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-400 font-mono-tabular">
                    <span>Saving complete video...</span>
                    <span>{saveProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-150"
                      style={{ width: `${saveProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {saveSuccess && (
                <p role="status" className="text-xs font-medium text-emerald-300">
                  {saveSuccess}
                </p>
              )}
              {saveError && (
                <p role="alert" className="text-xs font-medium text-rose-400">
                  {saveError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0"
                >
                  Back to Studio
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A36] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#e84b28] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4" />
                  {downloading ? `Saving ${saveProgress}%...` : 'Download Video'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
