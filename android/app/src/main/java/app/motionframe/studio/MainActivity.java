package app.ChuhaAI.studio;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ChuhaPermissionsPlugin.class);
        registerPlugin(ChuhaTextToSpeechPlugin.class);
        registerPlugin(ChuhaVideoDownloadPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
