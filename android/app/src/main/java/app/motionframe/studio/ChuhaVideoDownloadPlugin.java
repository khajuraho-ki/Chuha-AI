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
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("fileName", "chuha-ai-video.webm");
        String mime = call.getString("mimeType", "video/webm");
        String data = call.getString("base64", "");
        if (data.isEmpty()) { call.reject("Video data is empty."); return; }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            Uri savedUri;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Chuha AI");
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                savedUri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (savedUri == null) throw new Exception("Could not create a Downloads file.");
                try (OutputStream out = getContext().getContentResolver().openOutputStream(savedUri)) {
                    if (out == null) throw new Exception("Could not open the Downloads file.");
                    out.write(bytes);
                    out.flush();
                }
                ContentValues done = new ContentValues();
                done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContext().getContentResolver().update(savedUri, done, null, null);
            } else {
                File dir = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "Chuha AI");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("Could not create the app Downloads folder.");
                File file = new File(dir, name);
                try (FileOutputStream out = new FileOutputStream(file)) { out.write(bytes); }
                savedUri = Uri.fromFile(file);
            }
            JSObject result = new JSObject();
            result.put("uri", savedUri.toString());
            result.put("fileName", name);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Could not save video to Downloads: " + e.getMessage(), e);
        }
    }
}