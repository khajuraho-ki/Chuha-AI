package app.ChuhaAI.studio;

import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "ChuhaVideoDownload")
public class ChuhaVideoDownloadPlugin extends Plugin {
    private Uri activeUri;
    private OutputStream activeStream;
    private File activeFile;
    private String activeName;
    private long bytesWritten = 0;
    private long expectedBytes = -1;

    @PluginMethod
    public synchronized void begin(PluginCall call) {
        try {
            activeName = call.getString("fileName", "chuha-ai-video.webm");
            String mime = call.getString("mimeType", "video/webm");
            expectedBytes = call.getLong("expectedBytes", -1L);
            bytesWritten = 0;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, activeName);
                values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Chuha AI");
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                activeUri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (activeUri == null) throw new Exception("Android could not create the Downloads file.");
                activeStream = getContext().getContentResolver().openOutputStream(activeUri, "w");
            } else {
                File dir = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Chuha AI");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("Could not create the app Downloads folder.");
                activeFile = new File(dir, activeName);
                activeStream = new FileOutputStream(activeFile, false);
                activeUri = Uri.fromFile(activeFile);
            }
            if (activeStream == null) throw new Exception("Could not open the output video file.");
            JSObject out = new JSObject();
            out.put("started", true);
            call.resolve(out);
        } catch (Exception e) {
            cleanup(true);
            call.reject("Could not start video save: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public synchronized void writeChunk(PluginCall call) {
        try {
            if (activeStream == null) throw new Exception("Video save session is not open.");
            String chunk = call.getString("base64", "");
            if (chunk.isEmpty()) throw new Exception("Received an empty video chunk.");
            byte[] bytes = Base64.decode(chunk, Base64.DEFAULT);
            activeStream.write(bytes);
            bytesWritten += bytes.length;
            JSObject out = new JSObject();
            out.put("bytesWritten", bytesWritten);
            call.resolve(out);
        } catch (Exception e) {
            cleanup(true);
            call.reject("Video data could not be written: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public synchronized void finish(PluginCall call) {
        try {
            if (activeStream == null) throw new Exception("Video save session is not open.");
            activeStream.flush();
            activeStream.close();
            activeStream = null;
            if (expectedBytes >= 0 && bytesWritten != expectedBytes) {
                throw new Exception("Incomplete video: saved " + bytesWritten + " of " + expectedBytes + " bytes.");
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContext().getContentResolver().update(activeUri, done, null, null);
            }
            JSObject out = new JSObject();
            out.put("uri", activeUri.toString());
            out.put("fileName", activeName);
            out.put("bytesWritten", bytesWritten);
            cleanup(false);
            call.resolve(out);
        } catch (Exception e) {
            cleanup(true);
            call.reject("Video was not completely saved: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public synchronized void cancel(PluginCall call) {
        cleanup(true);
        call.resolve();
    }

    private void cleanup(boolean deleteOutput) {
        try { if (activeStream != null) activeStream.close(); } catch (Exception ignored) {}
        activeStream = null;
        if (deleteOutput && activeUri != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try { getContext().getContentResolver().delete(activeUri, null, null); } catch (Exception ignored) {}
        }
        if (deleteOutput && activeFile != null) { try { activeFile.delete(); } catch (Exception ignored) {} }
        activeUri = null;
        activeFile = null;
        activeName = null;
        bytesWritten = 0;
        expectedBytes = -1;
    }
}