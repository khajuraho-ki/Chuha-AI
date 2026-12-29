import { useEffect, useMemo, useState } from 'react';
import {
  deleteExportRecord,
  deleteVoiceProfile,
  getAllExports,
  getAllVoiceProfiles,
  saveExportRecord,
  saveVoiceProfile,
} from '../engine/svaraVoice/db';
import { COPY, DEFAULT_SCRIPT_HINGLISH, t } from '../engine/svaraVoice/i18n';
import type {
  ExportRecord,
  Locale,
  MasteringSettings,
  StudioTab,
  VoiceProfile,
} from '../engine/svaraVoice/studio';
import { saveClonedVoice } from '../engine/voiceCloneStore';
import { BoothView } from './voice-clone/BoothView';
import { ExportsView } from './voice-clone/ExportsView';
import { ProfilesView } from './voice-clone/ProfilesView';
import { StudioView } from './voice-clone/StudioView';
import { TextToVoiceView } from './voice-clone/TextToVoiceView';

interface VoiceClonerPanelProps {
  sceneId: string;
  onApply: (durationSec: number, text: string) => void;
  variant?: 'panel' | 'fullscreen';
  onAppliedNotice?: (message: string) => void;
}

const PREFS_KEY = 'svara_studio_prefs_v1';

const DEFAULT_MASTERING: MasteringSettings = {
  pitchSemitones: 0,
  speedRate: 1.0,
  eqPreset: 'youtube',
  warmthGainDb: 0,
  presenceGainDb: 0,
  highPassHz: 95,
  pauseBetweenLinesMs: 350,
  normalizeAudio: true,
  trimSilence: true,
  compressVoice: true,
};

function loadInitialPrefs(): {
  locale: Locale;
  script: string;
  activeProfileId: string | null;
  mastering: MasteringSettings;
} {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        locale: 'hinglish',
        script: DEFAULT_SCRIPT_HINGLISH,
        activeProfileId: null,
        mastering: DEFAULT_MASTERING,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      locale: parsed.locale === 'en' ? 'en' : 'hinglish',
      script: typeof parsed.script === 'string' ? parsed.script : DEFAULT_SCRIPT_HINGLISH,
      activeProfileId: typeof parsed.activeProfileId === 'string' ? parsed.activeProfileId : null,
      mastering: { ...DEFAULT_MASTERING, ...(parsed.mastering || {}) },
    };
  } catch {
    return {
      locale: 'hinglish',
      script: DEFAULT_SCRIPT_HINGLISH,
      activeProfileId: null,
      mastering: DEFAULT_MASTERING,
    };
  }
}

export function VoiceClonerPanel({
  sceneId,
  onApply,
  variant = 'panel',
  onAppliedNotice,
}: VoiceClonerPanelProps) {
  const initial = useMemo(() => loadInitialPrefs(), []);
  const [tab, setTab] = useState<StudioTab>('studio');
  const [locale, setLocale] = useState<Locale>(initial.locale);
  const [script, setScript] = useState<string>(initial.script);
  const [mastering, setMastering] = useState<MasteringSettings>(initial.mastering);
  const [profiles, setProfiles] = useState<VoiceProfile[]>([]);
  const [exportsList, setExportsList] = useState<ExportRecord[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(initial.activeProfileId);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([getAllVoiceProfiles(), getAllExports()])
      .then(([loadedProfiles, loadedExports]) => {
        if (!live) return;
        setProfiles(loadedProfiles);
        setExportsList(loadedExports);
        setActiveProfileId((cur) =>
          cur && loadedProfiles.some((x) => x.id === cur) ? cur : loadedProfiles[0]?.id || null,
        );
      })
      .catch((err) => console.error('Svara Studio database load failed', err))
      .finally(() => {
        if (live) setHydrated(true);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ locale, script, activeProfileId, mastering }),
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [locale, script, activeProfileId, mastering]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || null,
    [profiles, activeProfileId],
  );

  const handleSaveProfile = async (profile: VoiceProfile) => {
    await saveVoiceProfile(profile);
    setProfiles((cur) => [profile, ...cur.filter((p) => p.id !== profile.id)]);
    setActiveProfileId(profile.id);
  };

  const handleDeleteProfile = async (id: string) => {
    await deleteVoiceProfile(id);
    setProfiles((cur) => {
      const next = cur.filter((p) => p.id !== id);
      if (activeProfileId === id) setActiveProfileId(next[0]?.id || null);
      return next;
    });
  };

  const handleSaveExport = async (record: ExportRecord) => {
    await saveExportRecord(record);
    setExportsList((cur) => [record, ...cur.filter((x) => x.id !== record.id)]);
  };

  const handleDeleteExport = async (id: string) => {
    await deleteExportRecord(id);
    setExportsList((cur) => cur.filter((x) => x.id !== id));
  };

  const applyVoiceToScene = async (duration: number, text: string, blob: Blob) => {
    await saveClonedVoice(sceneId, blob, duration);
    onApply(duration, text);
    onAppliedNotice?.(
      locale === 'hinglish'
        ? 'Voiceover active video scene mein apply ho gaya.'
        : 'Voiceover applied to the active video scene.',
    );
  };

  const tabs: Array<{ id: StudioTab; label: string }> = [
    { id: 'studio', label: t(COPY.nav.studio, locale) },
    { id: 'tts', label: locale === 'hinglish' ? 'Text to Voice' : 'Text to Voice' },
    { id: 'profiles', label: t(COPY.nav.profiles, locale) },
    { id: 'booth', label: t(COPY.nav.booth, locale) },
    { id: 'exports', label: t(COPY.nav.exports, locale) },
  ];

  const isFullscreen = variant === 'fullscreen';

  return (
    <div
      className={
        isFullscreen
          ? 'min-h-0 flex-1 overflow-y-auto bg-[#F5F6F8] text-[#121417]'
          : 'max-h-[72vh] overflow-y-auto rounded-xl border border-[#E3E6EC] bg-[#F5F6F8] text-[#121417]'
      }
    >
      {/* Svara Studio Header / Tab Bar */}
      <div
        className={`sticky top-0 z-20 border-b border-[#E3E6EC] bg-white/95 backdrop-blur-sm ${
          isFullscreen ? 'px-4 py-3 sm:px-6' : 'px-3 py-2.5'
        }`}
      >
        <div className={isFullscreen ? 'mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3' : 'space-y-2.5'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className={`font-bold tracking-tight text-[#121417] ${isFullscreen ? 'text-base' : 'text-sm'}`}>
                Svara Studio
              </div>
              <div className="text-[11px] text-[#5B6270]">
                {locale === 'hinglish'
                  ? 'Hindi voice cloning, Text-to-Voice, recording booth aur WAV mastering'
                  : 'Hindi voice cloning, Text-to-Voice, recording booth, and WAV mastering'}
              </div>
            </div>

            {/* Hinglish / English Toggle */}
            <div className="flex items-center gap-0.5 rounded-lg bg-[#F0F2F5] p-0.5">
              {(
                [
                  ['hinglish', 'Hinglish'],
                  ['en', 'English'],
                ] as const
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    locale === code
                      ? 'bg-white text-[#121417] shadow-sm'
                      : 'text-[#5B6270] hover:text-[#121417]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <nav
            className="flex items-center gap-1 overflow-x-auto pb-0.5"
            aria-label="Svara Studio sections"
          >
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === item.id
                    ? 'bg-[#121417] text-white'
                    : 'text-[#5B6270] hover:bg-[#F0F2F5] hover:text-[#121417]'
                }`}
              >
                {item.label}
                {item.id === 'profiles' && profiles.length > 0 ? ` (${profiles.length})` : ''}
                {item.id === 'exports' && exportsList.length > 0 ? ` (${exportsList.length})` : ''}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <div className={isFullscreen ? 'mx-auto max-w-6xl px-4 py-6 sm:px-6' : 'p-3'}>
        {!hydrated ? (
          <div className="space-y-3 py-8">
            <div className="h-6 w-48 animate-pulse rounded bg-[#E3E6EC]" />
            <div className="h-40 animate-pulse rounded-xl bg-white border border-[#E3E6EC]" />
            <p className="text-center text-xs text-[#5B6270]">
              {locale === 'hinglish'
                ? 'Voice profiles aur exports load ho rahe hain...'
                : 'Loading voice profiles and exports...'}
            </p>
          </div>
        ) : (
          <>
            {tab === 'studio' && (
              <StudioView
                locale={locale}
                script={script}
                onChangeScript={setScript}
                profiles={profiles}
                activeProfile={activeProfile}
                onSelectProfile={setActiveProfileId}
                onQuickSaveProfile={handleSaveProfile}
                mastering={mastering}
                onChangeMastering={setMastering}
                onOpenProfiles={() => setTab('profiles')}
                onOpenBooth={() => setTab('booth')}
                onSaveExport={handleSaveExport}
                onApplyClonedVoice={(duration, text, blob) => {
                  void applyVoiceToScene(duration, text, blob);
                }}
              />
            )}

            {tab === 'tts' && (
              <TextToVoiceView
                locale={locale}
                script={script}
                onChangeScript={setScript}
                mastering={mastering}
                onSaveExport={handleSaveExport}
                onApplyToScene={(duration, text, blob) => {
                  void applyVoiceToScene(duration, text, blob);
                }}
              />
            )}

            {tab === 'profiles' && (
              <ProfilesView
                locale={locale}
                profiles={profiles}
                activeProfileId={activeProfileId}
                onSelectProfile={(id) => {
                  setActiveProfileId(id);
                  setTab('studio');
                }}
                onSaveProfile={handleSaveProfile}
                onDeleteProfile={handleDeleteProfile}
              />
            )}

            {tab === 'booth' && (
              <BoothView
                locale={locale}
                script={script}
                activeProfile={activeProfile}
                mastering={mastering}
                onSaveExport={handleSaveExport}
                onApplyToScene={(duration, text, blob) => {
                  void applyVoiceToScene(duration, text, blob);
                }}
              />
            )}

            {tab === 'exports' && (
              <ExportsView
                locale={locale}
                exportsList={exportsList}
                onDeleteExport={handleDeleteExport}
                onOpenBooth={() => setTab('booth')}
                onApplyToScene={(duration, text, blob) => {
                  void applyVoiceToScene(duration, text, blob);
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
