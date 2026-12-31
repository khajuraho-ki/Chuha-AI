package app.ChuhaAI.studio;

import android.os.Bundle;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ChuhaPermissionsPlugin.class);
        registerPlugin(ChuhaTextToSpeechPlugin.class);
        registerPlugin(ChuhaVideoDownloadPlugin.class);
        super.onCreate(savedInstanceState);

        // Android edge-to-edge: keep the WebView content below the status bar
        // and above the navigation bar so the app's top controls remain tappable.
        View content = findViewById(android.R.id.content);
        if (content != null) {
            ViewCompat.setOnApplyWindowInsetsListener(content, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.navigationBars()
                );
                view.setPadding(0, bars.top, 0, bars.bottom);
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(content);
        }
    }
}
