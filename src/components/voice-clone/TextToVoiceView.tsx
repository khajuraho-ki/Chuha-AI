import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import {
  NativeTts,
  isAndroidNativeApp,
  saveBlobToDevice,
  synthesizeNativeTtsToWavBlob,
  type NativeTtsVoice,
} from '../../engine/nativeBridge';
import {
  decodeBlobToAudioBuffer,
  detectScriptLanguage,
  encodeWavBlob,
  extractWaveformPeaks,
  formatClock,
  generateSrtContent,
  masterAudioToWav,
  triggerDownload,
} from '../../engine/svaraVoice/audioEngine';
import { SAMPLE_SCRIPTS } from '../../engine/svaraVoice/i18n';
import type { ExportRecord, Locale, MasteringSettings } from '../../engine/svaraVoice/studio';

interface TextToVoiceViewProps {
  locale: Locale;
  script: string;
  onChangeScript: (val: string) => void;
  mastering: MasteringSettings;
  onSaveExport: (record: ExportRecord) => Promise<void>;
  onApplyToScene?: (durationSec: number, text: string, audioBlob: Blob) => void;
}

interface UnifiedVoiceOption {
  voiceURI: string;
  name: string;
  lang: string;
  nativeVoice?: SpeechSynthesisVoice;
}

const TEST_LINE_HI = 'नमस्ते, यह आपके डिवाइस की सिस्टम आवाज़ का टेस्ट है।';
const TEST_LINE_EN = 'Hello, this is a preview of this built-in system voice.';

async function fetchServerTtsAudioBlob(text: string, lang: 'hi' | 'en'): Promise<Blob> {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 800), lang }),
  });
  if (!res.ok) {
    throw new Error('Server voice service is temporarily unavailable.');
  }
  const blob = await res.blob();
  if (blob.size < 100) {
    throw new Error('Received empty voice audio.');
  }
  return blob;
}

export function TextToVoiceView({
  locale,
  script,
  onChangeScript,
  mastering,
  onSaveExport,
  onApplyToScene,
}: TextToVoiceViewProps) {
  const isAndroidNative = isAndroidNativeApp();
  const [voices, setVoices] = useState<UnifiedVoiceOption[]>([]);
  const [selectedUri, setSelectedUri] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | 'hi' | 'en'>('all');
  const [pitch, setPitch] = useState(1.0);
  const [rate, setRate] = useState(1.0);
  const [volume, setVolume] = useState(1.0);

  const [speechState, setSpeechState] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const [activeCharIdx, setActiveCharIdx] = useState<number>(-1);
  const [notice, setNotice] = useState<string | null>(null);
  const [isErrorNotice, setIsErrorNotice] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const webSpeechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const supported = isAndroidNative || webSpeechSupported || true;

  const stopAudioEl = () => {
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.currentTime = 0;
      } catch {
        // Ignore
      }
      audioElRef.current = null;
    }
    if (audioUrlRef.current) {
      const url = audioUrlRef.current;
      audioUrlRef.current = null;
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const pickDefaultVoice = (sorted: UnifiedVoiceOption[]) => {
      if (sorted.length === 0) return;
      setSelectedUri((prev) => {
        if (prev && sorted.some((v) => v.voiceURI === prev)) return prev;
        const detected = detectScriptLanguage(script);
        const match =
          sorted.find((v) => v.lang.toLowerCase() === detected.toLowerCase()) ||
          sorted.find((v) => v.lang.toLowerCase().startsWith(detected.slice(0, 2))) ||
          sorted[0];
        return match ? match.voiceURI : '';
      });
    };

    const sortVoices = (list: UnifiedVoiceOption[]) =>
      [...list].sort((a, b) => {
        const rank = (lang: string) => {
          const l = lang.toLowerCase();
          if (l.startsWith('hi')) return 0;
          if (l === 'en-in') return 1;
          if (l.startsWith('en')) return 2;
          return 3;
        };
        return rank(a.lang) - rank(b.lang) || a.name.localeCompare(b.name);
      });

    if (isAndroidNative) {
      NativeTts.getVoices()
        .then((res) => {
          if (cancelled) return;
          const mapped: UnifiedVoiceOption[] = (res.voices || []).map((v: NativeTtsVoice) => ({
            voiceURI: v.voiceURI || v.name,
            name: v.name,
            lang: v.lang,
          }));
          const sorted = sortVoices(mapped);
          setVoices(sorted);
          pickDefaultVoice(sorted);
        })
        .catch(() => {
          // Engine will still initialize on first speak()
        });
      return () => {
        cancelled = true;
        void NativeTts.stop().catch(() => {});
      };
    }

    if (!webSpeechSupported) return;

    const loadVoices = () => {
      if (cancelled) return;
      const all = window.speechSynthesis.getVoices() || [];
      const mapped: UnifiedVoiceOption[] = all.map((v) => ({
        voiceURI: v.voiceURI,
        name: v.name,
        lang: v.lang,
        nativeVoice: v,
      }));
      const sorted = sortVoices(mapped);
      setVoices(sorted);
      pickDefaultVoice(sorted);
    };

    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    // Mobile Chrome sometimes loads voices slightly after mount without firing immediately
    const retryTimer = window.setTimeout(loadVoices, 500);
    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
      if (speakTimerRef.current) window.clearTimeout(speakTimerRef.current);
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
      stopAudioEl();
    };
  }, [isAndroidNative, webSpeechSupported]);

  const filteredVoices = useMemo(() => {
    if (langFilter === 'all') return voices;
    return voices.filter((v) => v.lang.toLowerCase().startsWith(langFilter));
  }, [voices, langFilter]);

  const selectedVoice = useMemo(
    () => voices.find((v) => v.voiceURI === selectedUri) || null,
    [voices, selectedUri],
  );

  const wordCount = useMemo(() => {
    const trimmed = script.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [script]);

  const estSeconds = useMemo(() => {
    if (wordCount === 0) return 0;
    return Math.round((wordCount / Math.max(85, 145 * rate)) * 60);
  }, [wordCount, rate]);

  const showInfo = (msg: string) => {
    setIsErrorNotice(false);
    setNotice(msg);
  };

  const showError = (msg: string) => {
    setIsErrorNotice(true);
    setNotice(msg);
  };

  const playServerTtsFallback = async (text: string, langTag: string) => {
    stopAudioEl();
    const shortLang: 'hi' | 'en' = langTag.toLowerCase().startsWith('hi') ? 'hi' : 'en';
    setSpeechState('speaking');
    setActiveCharIdx(-1);
    try {
      const blob = await fetchServerTtsAudioBlob(text, shortLang);
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audio.volume = Math.max(0.1, Math.min(1, volume));
      audio.playbackRate = Math.max(0.6, Math.min(1.6, rate));
      audioElRef.current = audio;

      audio.ontimeupdate = () => {
        if (audio.duration > 0) {
          setActiveCharIdx(Math.min(text.length, Math.floor((audio.currentTime / audio.duration) * text.length)));
        }
      };
      audio.onended = () => {
        stopAudioEl();
        setSpeechState('idle');
        setActiveCharIdx(-1);
      };
      audio.onerror = () => {
        stopAudioEl();
        setSpeechState('idle');
        setActiveCharIdx(-1);
        showError(
          locale === 'hinglish'
            ? 'Voice play nahi ho saki. Internet check karein ya Chrome browser mein kholein.'
            : 'Voice playback failed. Check your connection or open in Chrome.',
        );
      };
      await audio.play();
    } catch (err) {
      stopAudioEl();
      setSpeechState('idle');
      setActiveCharIdx(-1);
      showError(
        err instanceof Error
          ? err.message
          : locale === 'hinglish'
            ? 'Text-to-Voice abhi available nahi hai.'
            : 'Text-to-Voice is currently unavailable.',
      );
    }
  };

  const speakText = (text: string, voiceOverride?: UnifiedVoiceOption, trackBoundary = true) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setNotice(null);
    setIsErrorNotice(false);
    stopAudioEl();

    const chosen = voiceOverride || selectedVoice;
    const langTag = chosen?.lang || detectScriptLanguage(trimmed);

    if (isAndroidNative) {
      setSpeechState('speaking');
      setActiveCharIdx(-1);
      NativeTts.speak({
        text: trimmed,
        lang: langTag,
        pitch,
        rate,
        volume,
        voiceName: chosen?.name,
      })
        .then((res) => {
          if (res?.warning) {
            showInfo(res.warning);
          }
        })
        .catch((error: unknown) => {
          showError(
            error instanceof Error
              ? error.message
              : 'Android Text-to-Speech failed. Check Text-to-speech output in Android Settings.',
          );
        })
        .finally(() => {
          setSpeechState('idle');
          setActiveCharIdx(-1);
        });
      return;
    }

    // If browser has no SpeechSynthesis voices (common on mobile WebViews/Firefox), use server TTS directly
    if (!webSpeechSupported || voices.length === 0) {
      void playServerTtsFallback(trimmed, langTag);
      return;
    }

    if (speakTimerRef.current) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    try {
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume?.();
    } catch {
      // Ignore
    }

    setSpeechState('speaking');
    // Small delay after cancel() avoids Android Chrome silently dropping the new utterance
    speakTimerRef.current = window.setTimeout(() => {
      const u = new SpeechSynthesisUtterance(trimmed);
      if (chosen?.nativeVoice) {
        u.voice = chosen.nativeVoice;
        u.lang = chosen.nativeVoice.lang;
      } else {
        u.lang = langTag;
      }
      u.pitch = pitch;
      u.rate = rate;
      u.volume = volume;

      let started = false;
      u.onstart = () => {
        started = true;
      };

      if (trackBoundary) {
        u.onboundary = (event) => {
          if (typeof event.charIndex === 'number') {
            setActiveCharIdx(event.charIndex);
          }
        };
      }

      u.onend = () => {
        setSpeechState('idle');
        setActiveCharIdx(-1);
      };
      u.onerror = (ev) => {
        if (ev.error === 'canceled' || ev.error === 'interrupted') {
          setSpeechState('idle');
          setActiveCharIdx(-1);
          return;
        }
        // Automatically fall back to server TTS if device speechSynthesis fails on mobile
        if (!started) {
          void playServerTtsFallback(trimmed, langTag);
        } else {
          setSpeechState('idle');
          setActiveCharIdx(-1);
        }
      };

      try {
        window.speechSynthesis.speak(u);
      } catch {
        void playServerTtsFallback(trimmed, langTag);
      }
    }, 60);
  };

  const handlePlayToggle = () => {
    if (!script.trim()) return;
    setNotice(null);
    setIsErrorNotice(false);

    if (isAndroidNative && speechState === 'speaking') {
      void NativeTts.stop().catch(() => {});
      setSpeechState('idle');
      setActiveCharIdx(-1);
      return;
    }
    if (audioElRef.current) {
      if (speechState === 'speaking') {
        audioElRef.current.pause();
        setSpeechState('paused');
        return;
      }
      if (speechState === 'paused') {
        void audioElRef.current.play().catch(() => {});
        setSpeechState('speaking');
        return;
      }
    }
    if (speechState === 'speaking' && webSpeechSupported) {
      window.speechSynthesis.pause();
      setSpeechState('paused');
      return;
    }
    if (speechState === 'paused' && webSpeechSupported) {
      window.speechSynthesis.resume();
      setSpeechState('speaking');
      return;
    }
    speakText(script, undefined, true);
  };

  const handleStop = () => {
    if (speakTimerRef.current) {
      window.clearTimeout(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    stopAudioEl();
    if (isAndroidNative) void NativeTts.stop().catch(() => {});
    if (webSpeechSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    setSpeechState('idle');
    setActiveCharIdx(-1);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleTestVoice = (voice: UnifiedVoiceOption) => {
    setSelectedUri(voice.voiceURI);
    const sampleLine = voice.lang.toLowerCase().startsWith('hi') ? TEST_LINE_HI : TEST_LINE_EN;
    speakText(sampleLine, voice, false);
  };

  const handleCaptureWav = async () => {
    const trimmed = script.trim();
    if (!trimmed || isCapturing) return;
    setNotice(null);
    setIsErrorNotice(false);

    const langTag = selectedVoice?.lang || detectScriptLanguage(trimmed);
    const shortLang: 'hi' | 'en' = langTag.toLowerCase().startsWith('hi') ? 'hi' : 'en';

    // 1. Android Native APK: real offline TextToSpeech.synthesizeToFile() -> WAV!
    if (isAndroidNative) {
      setIsCapturing(true);
      try {
        const synth = await synthesizeNativeTtsToWavBlob({
          text: trimmed,
          lang: langTag,
          pitch,
          rate,
          voiceName: selectedVoice?.name,
        });

        let finalWav = synth.blob;
        let durationSec = Math.max(1, estSeconds);
        let sampleRate = 22050;
        let waveformPeaks: number[] = [];

        try {
          const decoded = await decodeBlobToAudioBuffer(synth.blob);
          finalWav = encodeWavBlob(decoded);
          durationSec = Number(decoded.duration.toFixed(1));
          sampleRate = decoded.sampleRate;
          waveformPeaks = extractWaveformPeaks(decoded, 96);
        } catch {
          // Keep original native WAV blob if WebView decoder skips PCM header variant
        }

        const fileName = `chuha_voice_${Date.now()}.wav`;
        const saved = await saveBlobToDevice(finalWav, fileName, 'audio/wav');

        await onSaveExport({
          id: `exp_${Date.now()}`,
          title: `Text to Voice — ${trimmed.slice(0, 32)}`,
          source: 'tts-capture',
          durationSec,
          sampleRate,
          sizeBytes: finalWav.size,
          createdAt: Date.now(),
          audioBlob: finalWav,
          scriptText: trimmed,
          waveformPeaks,
          appliedPreset: mastering.eqPreset,
        });

        if (onApplyToScene) {
          onApplyToScene(durationSec, trimmed, finalWav);
        }

        showInfo(
          synth.warning
            ? `${synth.warning} WAV save ho gaya: Downloads/Chuha AI/${saved.fileName}`
            : `Poori WAV voice save ho gayi: Downloads/Chuha AI/${saved.fileName}`,
        );
      } catch (err) {
        showError(
          err instanceof Error
            ? err.message
            : locale === 'hinglish'
              ? 'Android TTS se WAV banate waqt error aaya.'
              : 'Could not generate WAV from Android TTS.',
        );
      } finally {
        setIsCapturing(false);
      }
      return;
    }

    // 2. Web / Mobile Browser: synthesize directly via /api/tts and master to WAV (no getDisplayMedia required!)
    setIsCapturing(true);
    try {
      const mp3Blob = await fetchServerTtsAudioBlob(trimmed, shortLang);
      let outBlob = mp3Blob;
      let ext = 'mp3';
      let durationSec = Math.max(1, estSeconds);
      let sampleRate = 24000;
      let waveformPeaks: number[] = [];

      try {
        const mastered = await masterAudioToWav(mp3Blob, {
          ...mastering,
          pitchSemitones: Math.round((pitch - 1) * 12),
          trimSilence: true,
        });
        outBlob = mastered.wavBlob;
        ext = 'wav';
        durationSec = mastered.durationSec;
        sampleRate = mastered.sampleRate;
        waveformPeaks = mastered.waveformPeaks;
      } catch {
        // Fallback to raw decoded WAV or MP3
        try {
          const decoded = await decodeBlobToAudioBuffer(mp3Blob);
          outBlob = encodeWavBlob(decoded);
          ext = 'wav';
          durationSec = Number(decoded.duration.toFixed(1));
          sampleRate = decoded.sampleRate;
          waveformPeaks = extractWaveformPeaks(decoded, 96);
        } catch {
          // Download MP3 directly
        }
      }

      const fileName = `chuha_voice_${Date.now()}.${ext}`;
      triggerDownload(outBlob, fileName);

      await onSaveExport({
        id: `exp_${Date.now()}`,
        title: `Text to Voice — ${trimmed.slice(0, 32)}`,
        source: 'tts-capture',
        durationSec,
        sampleRate,
        sizeBytes: outBlob.size,
        createdAt: Date.now(),
        audioBlob: outBlob,
        scriptText: trimmed,
        waveformPeaks,
        appliedPreset: mastering.eqPreset,
      });

      if (onApplyToScene) {
        onApplyToScene(durationSec, trimmed, outBlob);
      }

      showInfo(
        locale === 'hinglish'
          ? `Voice ${ext.toUpperCase()} download ho gayi, Exports mein save ho gayi aur video scene mein apply ho gayi!`
          : `Voice ${ext.toUpperCase()} downloaded, saved to Exports, and applied to the active video scene.`,
      );
    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : locale === 'hinglish'
            ? 'Voice file download nahi ho saki. Internet check karein.'
            : 'Could not download voice audio. Please try again.',
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handleDownloadSrt = () => {
    if (!script.trim()) return;
    const srt = generateSrtContent(script, Math.round(145 * rate), mastering.pauseBetweenLinesMs);
    triggerDownload(new Blob([srt], { type: 'text/plain;charset=utf-8' }), `chuha_subtitles_${Date.now()}.srt`);
  };

  // Highlight active word/line slice during live playback
  const readProgressPct = useMemo(() => {
    if (speechState === 'idle' || activeCharIdx < 0 || script.length === 0) return 0;
    return Math.min(100, Math.round((activeCharIdx / script.length) * 100));
  }, [speechState, activeCharIdx, script.length]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#121417]">
            {locale === 'hinglish' ? 'Seedha Text to Voice' : 'Direct Text to Voice'}
          </h1>
          <p className="mt-1 text-sm text-[#5B6270] max-w-2xl">
            {locale === 'hinglish'
              ? 'Koi voice record karne ki zaroorat nahi — script dalein aur turant aawaz sunein ya WAV download karein.'
              : 'No voice sample needed—paste any script, hear it immediately, and download as WAV audio.'}
          </p>
        </div>

        <div className="text-xs text-[#5B6270] tabular-nums">
          {voices.length > 0
            ? `${voices.length} system voices available`
            : isAndroidNative
              ? 'Android system TTS ready'
              : 'Cloud & browser TTS ready'}{' '}
          <span aria-hidden="true">·</span> Free
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Script Input + Playback */}
        <section className="lg:col-span-8 rounded-xl border border-[#E3E6EC] bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E6EC] px-6 py-4 bg-[#FAFBFC]">
            <label htmlFor="tts-voice-select" className="text-xs font-semibold text-[#121417]">
              {locale === 'hinglish' ? 'System Voice Chunein' : 'Select System Voice'}
            </label>

            <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#E9ECF2]">
              {(
                [
                  ['all', 'All'],
                  ['hi', 'Hindi'],
                  ['en', 'English'],
                ] as const
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLangFilter(code)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                    langFilter === code
                      ? 'bg-white text-[#121417] shadow-sm'
                      : 'text-[#5B6270] hover:text-[#121417]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6 space-y-5">
            <select
              id="tts-voice-select"
              value={selectedUri}
              onChange={(e) => setSelectedUri(e.target.value)}
              className="w-full rounded-lg border border-[#D4D9E2] bg-white px-3.5 py-2.5 text-sm text-[#121417] focus:border-[#121417] focus:outline-none"
            >
              {filteredVoices.length === 0 ? (
                <option value="">
                  {locale === 'hinglish'
                    ? 'Auto Voice (Hindi / English fallback active)'
                    : 'Auto Voice (Hindi / English fallback active)'}
                </option>
              ) : (
                filteredVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} — {v.lang}
                  </option>
                ))
              )}
            </select>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="tts-script-box" className="text-xs font-semibold text-[#121417]">
                  {locale === 'hinglish' ? 'Script Likhein ya Paste Karein' : 'Script Text'}
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  {SAMPLE_SCRIPTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => onChangeScript(sample.text)}
                      className="rounded-md bg-[#F0F2F5] px-2.5 py-1 text-xs font-medium text-[#474F5E] hover:bg-[#E3E6EC] hover:text-[#121417] transition-colors whitespace-nowrap"
                    >
                      {sample.label}
                    </button>
                  ))}
                  {script.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        handleStop();
                        onChangeScript('');
                      }}
                      className="px-2 py-1 text-xs font-medium text-[#7C8494] hover:text-[#C93528] transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <textarea
                id="tts-script-box"
                value={script}
                onChange={(e) => onChangeScript(e.target.value)}
                rows={8}
                placeholder={
                  locale === 'hinglish'
                    ? 'Yahan apna script dalein — Play dabate hi aawaz aa jayegi...'
                    : 'Paste or type your script here and click Play Voice...'
                }
                className="w-full rounded-xl border border-[#E3E6EC] bg-[#FAFBFC] p-4 text-[15px] leading-relaxed text-[#121417] placeholder:text-[#8E96A4] focus:border-[#121417] focus:bg-white focus:outline-none resize-y studio-scroll"
              />

              {/* Subtle Playback Progress Bar */}
              {speechState !== 'idle' && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-[#E6E9EF] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C93528] transition-all duration-150"
                      style={{ width: `${Math.max(4, readProgressPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#5B6270] tabular-nums">
                    <span className="text-[#0E7A56] font-medium">
                      {speechState === 'paused' ? 'Paused' : 'Speaking now...'}
                    </span>
                    <span className="font-mono">{readProgressPct}%</span>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B6270] tabular-nums">
                <span>
                  <strong className="text-[#121417] font-semibold">{wordCount}</strong> words
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#121417] font-semibold">{script.length}</strong> chars
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  est. <strong className="text-[#121417] font-mono font-semibold">{formatClock(estSeconds)}</strong>
                </span>
              </div>
            </div>

            {/* Action Controls */}
            <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#E3E6EC]">
              <button
                type="button"
                onClick={handlePlayToggle}
                disabled={!supported || !script.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C93528] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#AD2B20] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {speechState === 'speaking' ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 ml-0.5" />
                )}
                {speechState === 'speaking'
                  ? isAndroidNative
                    ? 'Stop'
                    : 'Pause'
                  : speechState === 'paused'
                    ? 'Resume'
                    : locale === 'hinglish'
                      ? 'Voice Suno'
                      : 'Play Voice'}
              </button>

              {speechState !== 'idle' && (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D9E2] bg-white px-4 py-2.5 text-sm font-medium text-[#121417] hover:bg-[#F5F6F8] transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              )}

              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={handleCaptureWav}
                  disabled={!script.trim() || isCapturing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D9E2] bg-white px-3.5 py-2.5 text-xs font-medium text-[#121417] hover:bg-[#F5F6F8] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  {isCapturing ? 'Saving WAV...' : 'Download WAV'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  disabled={!script.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D9E2] bg-white px-3.5 py-2.5 text-xs font-medium text-[#121417] hover:bg-[#F5F6F8] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Download SRT
                </button>
              </div>
            </div>

            {notice && (
              <div
                role={isErrorNotice ? 'alert' : 'status'}
                className={`rounded-lg border px-4 py-3 text-xs leading-relaxed ${
                  isErrorNotice
                    ? 'bg-[#FEF2F1] border-[#F5C6C2] text-[#7D1D16]'
                    : 'bg-[#F5F6F8] border-[#DCE0E8] text-[#2A303C]'
                }`}
              >
                {notice}
              </div>
            )}
          </div>
        </section>

        {/* Right: Voice Controls & Quick Voice List */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#121417]">
                {locale === 'hinglish' ? 'Aawaz Controls' : 'Voice Controls'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPitch(1.0);
                  setRate(1.0);
                  setVolume(1.0);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5B6270] hover:text-[#121417]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#5B6270]">Pitch</span>
                  <span className="font-mono font-medium text-[#121417] tabular-nums">
                    {pitch.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.05}
                  value={pitch}
                  onChange={(e) => setPitch(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#5B6270]">Speed</span>
                  <span className="font-mono font-medium text-[#121417] tabular-nums">
                    {rate.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#5B6270]">Volume</span>
                  <span className="font-mono font-medium text-[#121417] tabular-nums">
                    {Math.round(volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>
            </div>
          </div>

          {/* Installed Voices Audition List */}
          <div className="rounded-xl border border-[#E3E6EC] bg-white overflow-hidden">
            <div className="border-b border-[#E3E6EC] px-5 py-3.5 text-xs font-bold text-[#121417]">
              {locale === 'hinglish'
                ? 'Installed Voices Test Karein'
                : 'Audition Installed Voices'}
            </div>

            {filteredVoices.length === 0 ? (
              <div className="p-5 text-xs text-[#5B6270]">
                {locale === 'hinglish'
                  ? 'Auto voice ready hai — upar "Voice Suno" dabayein.'
                  : 'Auto voice is ready — tap Play Voice above.'}
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto studio-scroll divide-y divide-[#E3E6EC]">
                {filteredVoices.slice(0, 24).map((v) => {
                  const isSelected = v.voiceURI === selectedUri;
                  return (
                    <div
                      key={v.voiceURI}
                      className={`flex items-center justify-between gap-3 px-5 py-2.5 text-xs transition-colors ${
                        isSelected ? 'bg-[#FAFBFC]' : 'hover:bg-[#FAFBFC]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedUri(v.voiceURI)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div
                          className={`truncate ${
                            isSelected ? 'font-semibold text-[#121417]' : 'text-[#2A303C]'
                          }`}
                        >
                          {v.name}
                        </div>
                        <div className="text-[11px] text-[#7C8494] font-mono">{v.lang}</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTestVoice(v)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D4D9E2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#121417] hover:bg-[#121417] hover:text-white hover:border-[#121417] transition-colors shrink-0"
                      >
                        <Volume2 className="h-3 w-3" />
                        Test
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
