import { useEffect, useState } from 'react';
import { CheckCircle2, FolderDown, Loader2, Mic, ShieldCheck, Wifi, X } from 'lucide-react';
import {
  checkStudioPermissions,
  hasPromptedPermissions,
  markPermissionsPrompted,
  requestStudioPermissions,
  type StudioPermissionStatus,
} from '../engine/permissions';

interface PermissionsModalProps {
  onComplete?: (status: StudioPermissionStatus) => void;
}

export function PermissionsModal({ onComplete }: PermissionsModalProps) {
  const [open, setOpen] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [status, setStatus] = useState<StudioPermissionStatus>({
    internet: typeof navigator !== 'undefined' ? navigator.onLine : true,
    microphone: false,
    media: false,
    allGranted: false,
  });

  useEffect(() => {
    if (hasPromptedPermissions()) return;

    let cancelled = false;
    void (async () => {
      const current = await checkStudioPermissions();
      if (cancelled) return;
      setStatus(current);
      if (current.allGranted) {
        markPermissionsPrompted();
        return;
      }
      setOpen(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!open) return null;

  const handleAllow = async () => {
    setRequesting(true);
    try {
      const result = await requestStudioPermissions();
      setStatus(result);
      onComplete?.(result);
      setOpen(false);
    } finally {
      setRequesting(false);
    }
  };

  const handleSkip = () => {
    markPermissionsPrompted();
    setOpen(false);
  };

  const items = [
    {
      icon: Wifi,
      title: 'Internet Access',
      desc: 'Online AI features, Cloud GPU video aur ads ke liye',
      granted: status.internet,
      tint: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      icon: Mic,
      title: 'Microphone (Mic)',
      desc: 'Svara Studio me awaaz record karne ke liye',
      granted: status.microphone,
      tint: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
    {
      icon: FolderDown,
      title: 'Audio Import (Storage)',
      desc: 'Device se reference audio file import karne ke liye, agar zaroorat ho',
      granted: status.media,
      tint: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chuha-permissions-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#13161F] text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF5A36]/15 text-[#FF5A36]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="chuha-permissions-title"
                className="font-display text-base font-bold text-white"
              >
                App Permissions
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Chuha AI ke sabhi features use karne ke liye permission allow karein
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
            aria-label="Skip permissions for now"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 p-5">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B0D12]/80 px-3.5 py-3"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${item.tint}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-white">{item.title}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-400">
                    {item.desc}
                  </div>
                </div>
                {item.granted && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                )}
              </div>
            );
          })}

          <p className="pt-1 text-[11px] leading-relaxed text-slate-400">
            Aapki recordings aur projects device par save hote hain. Agar aap Cloud Voice
            Cloning chunte hain, to reference audio aur script chune hue cloud provider ko
            processing ke liye bheje jaate hain. Aap phone ki Settings se permissions badal sakte hain.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-white/10 bg-[#0B0D12]/40 px-5 py-3.5">
          <button
            type="button"
            onClick={handleSkip}
            disabled={requesting}
            className="rounded-lg border border-white/15 bg-transparent px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50"
          >
            Baad me
          </button>
          <button
            type="button"
            onClick={() => void handleAllow()}
            disabled={requesting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A36] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#e84b28] disabled:opacity-60"
          >
            {requesting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Allowing...
              </>
            ) : (
              'Allow Permissions'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
