import { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  X,
} from 'lucide-react';
import {
  buildVideoColabNotebookBlob,
  getFreeCloudVideoServerPython,
  normalizeGradioUrl,
  testCloudVideoServer,
} from '../engine/cloudVideo';

interface CloudVideoModalProps {
  open: boolean;
  onClose: () => void;
  serverUrl: string;
  onSaveUrl: (url: string) => void;
}

export function CloudVideoModal({
  open,
  onClose,
  serverUrl,
  onSaveUrl,
}: CloudVideoModalProps) {
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [copied, setCopied] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setDraftUrl(serverUrl);
      setStatus(null);
    }
  }, [open, serverUrl]);

  if (!open) return null;

  const code = getFreeCloudVideoServerPython();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatus({ ok: false, message: 'Copy nahi ho paya — .ipynb notebook download karein.' });
    }
  };

  const handleDownloadNotebook = () => {
    const blob = buildVideoColabNotebookBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Chuha_AI_Free_Cloud_Video_Server.ipynb';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleTest = async () => {
    const clean = normalizeGradioUrl(draftUrl);
    if (!clean) {
      setStatus({ ok: false, message: 'Pehle https://xxxx.gradio.live link paste karein.' });
      return;
    }
    setIsTesting(true);
    setStatus(null);
    try {
      const res = await testCloudVideoServer(clean);
      setStatus({ ok: res.ok, message: res.message });
      if (res.ok) {
        onSaveUrl(clean);
        setDraftUrl(clean);
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = () => {
    const clean = normalizeGradioUrl(draftUrl);
    onSaveUrl(clean);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-video-setup-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#13161F] text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Cloud className="h-5 w-5 shrink-0 text-[#FF5A36]" />
              <h2
                id="cloud-video-setup-title"
                className="font-display text-lg font-bold text-white"
              >
                Free Cloud GPU Video Server
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-400">
              Bilkul Svara voice cloning jaisa — Google Colab ya Kaggle ke free T4 GPU se
              animation MP4 banayein. Zero API key, phone me 0 MB download.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          {/* Server URL Input */}
          <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#0B0D12] p-4">
            <label
              htmlFor="cloud-video-url-input"
              className="block text-xs font-semibold text-slate-200"
            >
              Apna https://xxxx.gradio.live link yahan paste karein:
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="cloud-video-url-input"
                type="url"
                value={draftUrl}
                onChange={(e) => {
                  setDraftUrl(e.target.value);
                  setStatus(null);
                }}
                placeholder="https://xxxx.gradio.live"
                className="flex-1 rounded-lg border border-white/12 bg-[#13161F] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-[#FF5A36] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={isTesting || !draftUrl.trim()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#1D2230] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#272D40] disabled:opacity-45 whitespace-nowrap"
              >
                {isTesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Test Connection
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="shrink-0 rounded-lg bg-[#FF5A36] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#e84b28] whitespace-nowrap"
              >
                Save
              </button>
            </div>

            {status && (
              <p
                className={`text-xs font-medium ${
                  status.ok ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {status.message}
              </p>
            )}
          </div>

          {/* 3-Step Hinglish Guide */}
          <div className="space-y-2 text-sm text-slate-300">
            <p className="font-semibold text-white">
              Free link kaise banayein (sirf 2 minute):
            </p>
            <ol className="list-decimal space-y-1.5 pl-5 text-slate-300 leading-relaxed">
              <li>
                Niche se <strong className="text-white">.ipynb Notebook</strong> download karein
                aur Google Colab ya Kaggle par upload karein.
              </li>
              <li>
                GPU on karein:{' '}
                <span className="text-slate-200">
                  Colab → Runtime → Change runtime type → T4 GPU
                </span>{' '}
                (ya <span className="text-slate-200">Kaggle → GPU T4 x2, Internet ON</span>).
              </li>
              <li>
                Cell Run karein — lagbhag 2 minute baad jo{' '}
                <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#FF856B]">
                  https://xxxx.gradio.live
                </code>{' '}
                link mile, use upar paste karke <strong className="text-white">Test & Save</strong>{' '}
                karein.
              </li>
            </ol>
          </div>

          {/* Download / Copy / Open Links */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadNotebook}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#FF5A36] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#e84b28] whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Download .ipynb Notebook
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/15 bg-[#0B0D12] px-4 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-white/5 whitespace-nowrap"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copied ? 'Copied' : 'Copy Python Cell'}
            </button>

            <a
              href="https://colab.research.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 underline decoration-white/25 underline-offset-4 hover:text-white hover:decoration-white whitespace-nowrap"
            >
              Google Colab
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <a
              href="https://www.kaggle.com/code"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 underline decoration-white/25 underline-offset-4 hover:text-white hover:decoration-white whitespace-nowrap"
            >
              Kaggle
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <pre className="max-h-56 overflow-auto rounded-lg border border-white/10 bg-[#0B0D12] p-4 font-mono text-[11px] leading-relaxed text-slate-300">
            <code>{code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
