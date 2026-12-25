package app.moonspots.berlin;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

// Opens Android's share sheet for the page (src/app/15-share.js): a web view has no navigator.share.
//   Capacitor.nativePromise('ShareSheet', 'share', { text, png })   png: a picture (base64), or left out
@CapacitorPlugin(name = "ShareSheet")
public class SharePlugin extends Plugin {
    @PluginMethod
    public void share(PluginCall call) {
        String text = call.getString("text", ""), png = call.getString("png");
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.putExtra(Intent.EXTRA_TEXT, text);
            if (png == null) {
                send.setType("text/plain");
            } else { // one file in the app's cache, written over each time; only the app that is picked may read it
                File dir = new File(getContext().getCacheDir(), "shared"), file = new File(dir, "moon-spots.png");
                dir.mkdirs();
                try (FileOutputStream out = new FileOutputStream(file)) { out.write(Base64.decode(png, Base64.DEFAULT)); }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
                send.setType("image/png");
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.setClipData(ClipData.newRawUri("", uri));
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
            getActivity().startActivity(Intent.createChooser(send, null));
            call.resolve();
        } catch (Exception e) {
            call.reject("share failed: " + e.getMessage());
        }
    }
}
