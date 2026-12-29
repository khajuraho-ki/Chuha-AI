package app.motionframe.studio;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;

@CapacitorPlugin(
    name = "ChuhaPermissions",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(
            alias = "mediaModern",
            strings = {
                Manifest.permission.READ_MEDIA_AUDIO,
                Manifest.permission.READ_MEDIA_VIDEO
            }
        ),
        @Permission(alias = "storageRead", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "storageWrite", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class ChuhaPermissionsPlugin extends Plugin {

    private JSObject buildStatus() {
        Context ctx = getContext();
        boolean internet = ContextCompat.checkSelfPermission(ctx, Manifest.permission.INTERNET) == PackageManager.PERMISSION_GRANTED;
        boolean microphone = ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        boolean media;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            boolean audioOk = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_AUDIO) == PackageManager.PERMISSION_GRANTED;
            boolean videoOk = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_VIDEO) == PackageManager.PERMISSION_GRANTED;
            media = audioOk && videoOk;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            media = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
        } else {
            boolean readOk = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
            boolean writeOk = ContextCompat.checkSelfPermission(ctx, Manifest.permission.WRITE_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
            media = readOk && writeOk;
        }

        JSObject ret = new JSObject();
        ret.put("internet", internet);
        ret.put("microphone", microphone);
        ret.put("media", media);
        ret.put("allGranted", internet && microphone && media);
        return ret;
    }

    @PluginMethod
    public void checkStudioPermissions(PluginCall call) {
        call.resolve(buildStatus());
    }

    @PluginMethod
    public void requestStudioPermissions(PluginCall call) {
        List<String> aliases = new ArrayList<>();
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            aliases.add("microphone");
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (getPermissionState("mediaModern") != PermissionState.GRANTED) {
                aliases.add("mediaModern");
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (getPermissionState("storageRead") != PermissionState.GRANTED) {
                aliases.add("storageRead");
            }
        } else {
            if (getPermissionState("storageRead") != PermissionState.GRANTED) {
                aliases.add("storageRead");
            }
            if (getPermissionState("storageWrite") != PermissionState.GRANTED) {
                aliases.add("storageWrite");
            }
        }

        if (aliases.isEmpty()) {
            call.resolve(buildStatus());
            return;
        }

        requestPermissionForAliases(
            aliases.toArray(new String[0]),
            call,
            "permissionsCallback"
        );
    }

    @PermissionCallback
    private void permissionsCallback(PluginCall call) {
        call.resolve(buildStatus());
    }
}
