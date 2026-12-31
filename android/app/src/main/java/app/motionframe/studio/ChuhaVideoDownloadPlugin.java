package app.ChuhaAI.studio;

import android.content.ContentValues;
import android.media.MediaScannerConnection;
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
import java.io.BufferedOutputStream;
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

    private String sanitizeFileName(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "chuha-ai-" + System.currentTimeMillis() + ".webm";
        }
        String cleaned = raw.trim().replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "-");
        return cleaned.length() > 120 ? cleaned.substring(cleaned.length() - 120) : cleaned;
    }

    @PluginMethod
    public synchronized void begin(PluginCall call) {
        // Clean up any abandoned previous session before opening a new file
        cleanup(true);
        try {
            activeName = sanitizeFileName(call.getString("fileName", "chuha-ai-video.webm"));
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
                if (activeUri == null) {
                    throw new Exception("Android could not create the Downloads file.");
                }
                OutputStream rawOut = getContext().getContentResolver().openOutputStream(activeUri, "wt");
                if (rawOut == null) {
                    rawOut = getContext().getContentResolver().openOutputStream(activeUri, "w");
                }
                if (rawOut == null) {
                    throw new Exception("Could not open the output file stream.");
                }
                activeStream = new BufferedOutputStream(rawOut, 64 * 1024);
            } else {
                File dir = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Chuha AI");
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new Exception("Could not create the app Downloads folder.");
                }
                activeFile = new File(dir, activeName);
                activeStream = new BufferedOutputStream(new FileOutputStream(activeFile, false), 64 * 1024);
                activeUri = Uri.fromFile(activeFile);
            }

            JSObject out = new JSObject();
            out.put("started", true);
            out.put("fileName", activeName);
            call.resolve(out);
        } catch (Exception e) {
            cleanup(true);
            call.reject("Could not start file save: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public synchronized void writeChunk(PluginCall call) {
        try {
            if (activeStream == null) {
                throw new Exception("File save session is not open.");
            }
            String chunk = call.getString("base64", "");
            if (chunk.isEmpty()) {
                throw new Exception("Received an empty file chunk.");
            }
            byte[] bytes = Base64.decode(chunk, Base64.DEFAULT);
            activeStream.write(bytes);
            bytesWritten += bytes.length;
            JSObject out = new JSObject();
            out.put("bytesWritten", bytesWritten);
            call.resolve(out);
        } catch (Exception e) {
            cleanup(true);
            call.reject("File data could not be written: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public synchronized void finish(PluginCall call) {
        try {
            if (activeStream == null) {
                throw new Exception("File save session is not open.");
            }
            activeStream.flush();
            activeStream.close();
            activeStream = null;

            if (expectedBytes >= 0 && bytesWritten != expectedBytes) {
                throw new Exception("Incomplete file: saved " + bytesWritten + " of " + expectedBytes + " bytes.");
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContext().getContentResolver().update(activeUri, done, null, null);
            } else if (activeFile != null) {
                MediaScannerConnection.scanFile(
                    getContext(),
                    new String[] { activeFile.getAbsolutePath() },
                    null,
                    null
                );
            }

            JSObject out = new JSObject();
            out.put("uri", activeUri != null ? activeUri.toString() : "");
            out.put("fileName", activeName);
            out.put("bytesWritten", bytesWritten);
            cleanup(false);
            call.resolve(out);
        } catch (Exception e) {
            cleanup(true);
            call.reject("File was not completely saved: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public synchronized void cancel(PluginCall call) {
        cleanup(true);
        call.resolve();
    }

    private void cleanup(boolean deleteOutput) {
        if (activeStream != null) {
            try {
                activeStream.close();
            } catch (Exception ignored) {}
            activeStream = null;
        }
        if (deleteOutput && activeUri != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                getContext().getContentResolver().delete(activeUri, null, null);
            } catch (Exception ignored) {}
        }
        if (deleteOutput && activeFile != null) {
            try {
                activeFile.delete();
            } catch (Exception ignored) {}
        }
        activeUri = null;
        activeFile = null;
        activeName = null;
        bytesWritten = 0;
        expectedBytes = -1;
    }
}