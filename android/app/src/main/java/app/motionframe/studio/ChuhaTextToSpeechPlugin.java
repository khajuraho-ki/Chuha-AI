package app.ChuhaAI.studio;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name = "ChuhaTextToSpeech")
public class ChuhaTextToSpeechPlugin extends Plugin {
    private TextToSpeech tts;
    private volatile boolean ready = false;
    private volatile int initStatus = TextToSpeech.ERROR;
    private final Map<String, PluginCall> pending = new ConcurrentHashMap<>();

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), status -> {
            initStatus = status;
            ready = status == TextToSpeech.SUCCESS;
            if (ready) {
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) { resolvePending(id, null); }
                    @Override public void onError(String id) { resolvePending(id, "Android speech engine could not speak this text."); }
                });
            } else {
                for (PluginCall call : pending.values()) call.reject("Android Text-to-Speech engine could not initialize.");
                pending.clear();
            }
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "").trim();
        if (text.isEmpty()) { call.reject("Text is empty."); return; }
        String language = call.getString("lang", "hi-IN");
        double pitch = call.getDouble("pitch", 1.0);
        double rate = call.getDouble("rate", 1.0);
        String id = "chuha-tts-" + System.nanoTime();
        call.setKeepAlive(true);
        pending.put(id, call);
        getActivity().runOnUiThread(() -> {
            if (!ready || tts == null) {
                pending.remove(id);
                call.reject(initStatus == TextToSpeech.ERROR
                    ? "Android Text-to-Speech engine could not start. Set Google Speech Services or your phone manufacturer TTS as the default engine in Android Settings."
                    : "Android Text-to-Speech is still starting. Please try again in a moment.");
                return;
            }
            Locale locale = Locale.forLanguageTag(language.replace('_', '-'));
            int languageResult = tts.setLanguage(locale);
            if (languageResult == TextToSpeech.LANG_NOT_SUPPORTED || languageResult == TextToSpeech.LANG_MISSING_DATA) {
                pending.remove(id);
                call.reject("Hindi voice data is not installed. In Android Settings, open Text-to-speech output and install Hindi voice data, then select an available TTS engine.");
                return;
            }
            tts.setPitch((float) Math.max(0.5, Math.min(2.0, pitch)));
            tts.setSpeechRate((float) Math.max(0.5, Math.min(2.0, rate)));
            int result = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
            if (result == TextToSpeech.ERROR) {
                pending.remove(id);
                call.reject("Android Text-to-Speech could not start.");
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) tts.stop();
        for (PluginCall pendingCall : pending.values()) pendingCall.reject("Speech stopped.");
        pending.clear();
        call.resolve();
    }

    private void resolvePending(String id, String error) {
        PluginCall call = pending.remove(id);
        if (call == null) return;
        getActivity().runOnUiThread(() -> {
            if (error == null) call.resolve();
            else call.reject(error);
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        super.handleOnDestroy();
    }
}
