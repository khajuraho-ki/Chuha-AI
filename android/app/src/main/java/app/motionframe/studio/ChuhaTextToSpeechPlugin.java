package app.ChuhaAI.studio;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.RandomAccessFile;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(name = "ChuhaTextToSpeech")
public class ChuhaTextToSpeechPlugin extends Plugin {
    private static final int MAX_CHUNK_CHARS = 350;
    private TextToSpeech tts;
    private volatile boolean ready = false;
    private volatile boolean triedGoogleFallback = false;
    private volatile int initStatus = TextToSpeech.ERROR;
    private volatile CountDownLatch initLatch = new CountDownLatch(1);
    private volatile String activeEngineName = "";

    private final Map<String, PluginCall> pending = new ConcurrentHashMap<>();
    private final Map<String, AtomicInteger> remainingChunks = new ConcurrentHashMap<>();
    private final Map<String, String> utteranceToGroup = new ConcurrentHashMap<>();
    private final Map<String, File> synthFiles = new ConcurrentHashMap<>();
    private final Map<String, String> synthWarnings = new ConcurrentHashMap<>();

    @Override
    public void load() {
        initTtsEngine(null);
    }

    private void initTtsEngine(String enginePackage) {
        initLatch = new CountDownLatch(1);
        ready = false;
        TextToSpeech.OnInitListener listener = status -> {
            initStatus = status;
            if (status == TextToSpeech.SUCCESS && tts != null) {
                ready = true;
                try {
                    String def = tts.getDefaultEngine();
                    activeEngineName = enginePackage != null ? enginePackage : (def != null ? def : "");
                } catch (Exception ignored) {}
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {}

                    @Override
                    public void onDone(String utteranceId) {
                        handleUtteranceComplete(utteranceId, null);
                    }

                    @Override
                    public void onError(String utteranceId) {
                        handleUtteranceComplete(utteranceId, "Android speech engine could not speak this text.");
                    }

                    @Override
                    public void onError(String utteranceId, int errorCode) {
                        handleUtteranceComplete(utteranceId, "Android speech engine error (" + errorCode + ").");
                    }
                });
                initLatch.countDown();
            } else if (!triedGoogleFallback && enginePackage == null) {
                triedGoogleFallback = true;
                try {
                    if (tts != null) tts.shutdown();
                } catch (Exception ignored) {}
                tts = null;
                initTtsEngine("com.google.android.tts");
            } else {
                ready = false;
                initLatch.countDown();
                for (PluginCall call : pending.values()) {
                    call.reject("Android Text-to-Speech engine could not initialize.");
                }
                pending.clear();
            }
        };

        try {
            if (enginePackage != null) {
                tts = new TextToSpeech(getContext().getApplicationContext(), listener, enginePackage);
            } else {
                tts = new TextToSpeech(getContext().getApplicationContext(), listener);
            }
        } catch (Exception e) {
            ready = false;
            initLatch.countDown();
        }
    }

    private boolean waitUntilReady(long timeoutMs) {
        if (ready && tts != null) return true;
        try {
            initLatch.await(timeoutMs, TimeUnit.MILLISECONDS);
        } catch (InterruptedException ignored) {}
        return ready && tts != null;
    }

    private void handleUtteranceComplete(String utteranceId, String error) {
        if (utteranceId == null) return;
        String groupId = utteranceToGroup.remove(utteranceId);
        if (groupId == null) return;

        if (error != null) {
            remainingChunks.remove(groupId);
            resolveGroup(groupId, error, false);
            return;
        }

        AtomicInteger left = remainingChunks.get(groupId);
        if (left == null || left.decrementAndGet() <= 0) {
            remainingChunks.remove(groupId);
            resolveGroup(groupId, null, false);
        }
    }

    private void resolveGroup(String groupId, String error, boolean stopped) {
        PluginCall call = pending.remove(groupId);
        if (call == null) return;

        File synthFile = synthFiles.get(groupId);
        String warning = synthWarnings.remove(groupId);

        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            if (error != null && !stopped) {
                if (synthFile != null) {
                    synthFiles.remove(groupId);
                    try { synthFile.delete(); } catch (Exception ignored) {}
                }
                call.reject(error);
                return;
            }
            if (synthFile != null) {
                JSObject res = new JSObject();
                res.put("fileId", groupId);
                res.put("totalBytes", synthFile.length());
                res.put("mimeType", "audio/wav");
                if (warning != null && !warning.isEmpty()) {
                    res.put("warning", warning);
                }
                call.resolve(res);
                return;
            }
            JSObject res = new JSObject();
            res.put("completed", !stopped);
            res.put("stopped", stopped);
            if (warning != null && !warning.isEmpty()) {
                res.put("warning", warning);
            }
            call.resolve(res);
        });
    }

    private String applyBestVoiceOrLanguage(String requestedLang, String requestedVoiceName) {
        if (tts == null) return "";
        try {
            Set<Voice> allVoices = tts.getVoices();
            if (requestedVoiceName != null && !requestedVoiceName.trim().isEmpty() && allVoices != null) {
                for (Voice v : allVoices) {
                    if (v != null && requestedVoiceName.equals(v.getName())) {
                        int vr = tts.setVoice(v);
                        if (vr == TextToSpeech.SUCCESS) {
                            return "";
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        String normalized = (requestedLang != null ? requestedLang : "hi-IN").replace('_', '-');
        Locale primary = Locale.forLanguageTag(normalized);
        List<Locale> candidates = new ArrayList<>();
        candidates.add(primary);
        if (normalized.toLowerCase(Locale.ROOT).startsWith("hi")) {
            candidates.add(new Locale("hi", "IN"));
            candidates.add(new Locale("hi"));
        }
        candidates.add(new Locale("en", "IN"));
        candidates.add(Locale.US);
        candidates.add(Locale.getDefault());

        for (int i = 0; i < candidates.size(); i++) {
            Locale loc = candidates.get(i);
            int res = tts.setLanguage(loc);
            if (res != TextToSpeech.LANG_NOT_SUPPORTED && res != TextToSpeech.LANG_MISSING_DATA) {
                if (i == 0) return "";
                return "Selected voice data is missing; speaking with " + loc.toLanguageTag() + " fallback voice.";
            }
        }

        // Final fallback: pick any installed voice on the device
        try {
            Set<Voice> allVoices = tts.getVoices();
            if (allVoices != null) {
                for (Voice v : allVoices) {
                    if (v != null && tts.setVoice(v) == TextToSpeech.SUCCESS) {
                        return "Hindi voice data is missing; using installed voice: " + v.getName() + ".";
                    }
                }
            }
        } catch (Exception ignored) {}

        return "Default Android TTS voice used (Hindi voice pack can be added in Android Settings > Text-to-speech).";
    }

    private List<String> chunkText(String text) {
        List<String> out = new ArrayList<>();
        String trimmed = text.trim();
        if (trimmed.length() <= MAX_CHUNK_CHARS) {
            out.add(trimmed);
            return out;
        }
        String[] words = trimmed.split("\\s+");
        StringBuilder current = new StringBuilder();
        for (String w : words) {
            if (current.length() > 0 && current.length() + 1 + w.length() > MAX_CHUNK_CHARS) {
                out.add(current.toString());
                current.setLength(0);
            }
            if (current.length() > 0) current.append(' ');
            current.append(w);
        }
        if (current.length() > 0) out.add(current.toString());
        return out;
    }

    @PluginMethod
    public void getVoices(PluginCall call) {
        new Thread(() -> {
            boolean ok = waitUntilReady(2500);
            JSObject out = new JSObject();
            JSArray arr = new JSArray();
            if (ok && tts != null) {
                try {
                    Set<Voice> voices = tts.getVoices();
                    if (voices != null) {
                        for (Voice v : voices) {
                            if (v == null || v.getLocale() == null) continue;
                            JSObject item = new JSObject();
                            item.put("name", v.getName());
                            item.put("lang", v.getLocale().toLanguageTag());
                            item.put("voiceURI", v.getName());
                            item.put("requiresNetwork", v.isNetworkConnectionRequired());
                            arr.put(item);
                        }
                    }
                } catch (Exception ignored) {}
            }
            out.put("voices", arr);
            out.put("ready", ok);
            out.put("engine", activeEngineName);
            call.resolve(out);
        }).start();
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "").trim();
        if (text.isEmpty()) {
            call.reject("Text is empty.");
            return;
        }
        String language = call.getString("lang", "hi-IN");
        String voiceName = call.getString("voiceName", "");
        double pitch = call.getDouble("pitch", 1.0);
        double rate = call.getDouble("rate", 1.0);
        double volume = call.getDouble("volume", 1.0);
        String groupId = "chuha-tts-" + System.nanoTime();

        call.setKeepAlive(true);
        pending.put(groupId, call);

        new Thread(() -> {
            if (!waitUntilReady(4000)) {
                pending.remove(groupId);
                call.reject(
                    initStatus == TextToSpeech.ERROR
                        ? "Android Text-to-Speech could not start. Install or enable Google Speech Services in Android Settings."
                        : "Android Text-to-Speech is still starting. Please try again."
                );
                return;
            }

            if (getActivity() == null) {
                pending.remove(groupId);
                return;
            }
            getActivity().runOnUiThread(() -> {
                String warning = applyBestVoiceOrLanguage(language, voiceName);
                if (!warning.isEmpty()) {
                    synthWarnings.put(groupId, warning);
                }

                tts.setPitch((float) Math.max(0.5, Math.min(2.0, pitch)));
                tts.setSpeechRate((float) Math.max(0.5, Math.min(2.0, rate)));

                Bundle params = new Bundle();
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, (float) Math.max(0.1, Math.min(1.0, volume)));

                List<String> chunks = chunkText(text);
                remainingChunks.put(groupId, new AtomicInteger(chunks.size()));

                boolean startedAny = false;
                for (int i = 0; i < chunks.size(); i++) {
                    String uid = groupId + "-" + i;
                    utteranceToGroup.put(uid, groupId);
                    int mode = (i == 0) ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
                    int res = tts.speak(chunks.get(i), mode, params, uid);
                    if (res == TextToSpeech.SUCCESS) {
                        startedAny = true;
                    } else {
                        utteranceToGroup.remove(uid);
                    }
                }

                if (!startedAny) {
                    remainingChunks.remove(groupId);
                    synthWarnings.remove(groupId);
                    pending.remove(groupId);
                    call.reject("Android Text-to-Speech could not start speaking.");
                }
            });
        }).start();
    }

    @PluginMethod
    public void synthesizeToFile(PluginCall call) {
        String text = call.getString("text", "").trim();
        if (text.isEmpty()) {
            call.reject("Text is empty.");
            return;
        }
        String language = call.getString("lang", "hi-IN");
        String voiceName = call.getString("voiceName", "");
        double pitch = call.getDouble("pitch", 1.0);
        double rate = call.getDouble("rate", 1.0);
        String groupId = "chuha-wav-" + System.nanoTime();

        call.setKeepAlive(true);
        pending.put(groupId, call);

        new Thread(() -> {
            if (!waitUntilReady(4000)) {
                pending.remove(groupId);
                call.reject("Android Text-to-Speech is not ready yet. Please try again.");
                return;
            }

            File outFile = new File(getContext().getCacheDir(), groupId + ".wav");
            synthFiles.put(groupId, outFile);

            if (getActivity() == null) {
                synthFiles.remove(groupId);
                pending.remove(groupId);
                try { outFile.delete(); } catch (Exception ignored) {}
                return;
            }
            getActivity().runOnUiThread(() -> {
                String warning = applyBestVoiceOrLanguage(language, voiceName);
                if (!warning.isEmpty()) {
                    synthWarnings.put(groupId, warning);
                }

                tts.setPitch((float) Math.max(0.5, Math.min(2.0, pitch)));
                tts.setSpeechRate((float) Math.max(0.5, Math.min(2.0, rate)));

                String safeText = text.length() > 3800 ? text.substring(0, 3800) : text;
                String uid = groupId + "-0";
                utteranceToGroup.put(uid, groupId);
                remainingChunks.put(groupId, new AtomicInteger(1));

                Bundle params = new Bundle();
                int res = tts.synthesizeToFile(safeText, params, outFile, uid);
                if (res != TextToSpeech.SUCCESS) {
                    utteranceToGroup.remove(uid);
                    remainingChunks.remove(groupId);
                    synthWarnings.remove(groupId);
                    synthFiles.remove(groupId);
                    pending.remove(groupId);
                    try { outFile.delete(); } catch (Exception ignored) {}
                    call.reject("Could not synthesize WAV file on this device.");
                }
            });
        }).start();
    }

    @PluginMethod
    public void readSynthChunk(PluginCall call) {
        String fileId = call.getString("fileId", "");
        long offset = call.getLong("offset", 0L);
        int length = call.getInt("length", 128 * 1024);
        File file = synthFiles.get(fileId);
        if (file == null || !file.exists()) {
            call.reject("Synthesized audio file not found.");
            return;
        }
        try (RandomAccessFile raf = new RandomAccessFile(file, "r")) {
            long total = raf.length();
            if (offset >= total) {
                JSObject empty = new JSObject();
                empty.put("base64", "");
                empty.put("bytesRead", 0);
                empty.put("done", true);
                call.resolve(empty);
                return;
            }
            int toRead = (int) Math.min(Math.max(1, length), total - offset);
            byte[] buf = new byte[toRead];
            raf.seek(offset);
            int read = raf.read(buf);
            if (read <= 0) {
                JSObject empty = new JSObject();
                empty.put("base64", "");
                empty.put("bytesRead", 0);
                empty.put("done", true);
                call.resolve(empty);
                return;
            }
            String b64 = Base64.encodeToString(buf, 0, read, Base64.NO_WRAP);
            JSObject out = new JSObject();
            out.put("base64", b64);
            out.put("bytesRead", read);
            out.put("done", offset + read >= total);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("Failed to read synthesized audio: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void closeSynthFile(PluginCall call) {
        String fileId = call.getString("fileId", "");
        File file = synthFiles.remove(fileId);
        if (file != null) {
            try { file.delete(); } catch (Exception ignored) {}
        }
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) {
            try { tts.stop(); } catch (Exception ignored) {}
        }
        List<String> groups = new ArrayList<>(pending.keySet());
        utteranceToGroup.clear();
        remainingChunks.clear();
        for (String groupId : groups) {
            resolveGroup(groupId, null, true);
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        for (File f : synthFiles.values()) {
            try { f.delete(); } catch (Exception ignored) {}
        }
        synthFiles.clear();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {}
            tts = null;
        }
        super.handleOnDestroy();
    }
}
