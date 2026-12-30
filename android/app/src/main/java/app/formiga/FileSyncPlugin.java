package app.formiga;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Reads and writes one user-chosen file through Android's Storage Access Framework (Drive, Dropbox, local). */
@CapacitorPlugin(name = "FileSync")
public class FileSyncPlugin extends Plugin {

  @PluginMethod
  public void createFile(PluginCall call) {
    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType("application/json");
    intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "formiga.json"));
    intent.addFlags(persistableFlags());
    startActivityForResult(call, intent, "pickResult");
  }

  @PluginMethod
  public void openFile(PluginCall call) {
    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
    intent.addCategory(Intent.CATEGORY_OPENABLE);
    intent.setType("*/*");
    intent.addFlags(persistableFlags());
    startActivityForResult(call, intent, "pickResult");
  }

  @ActivityCallback
  private void pickResult(PluginCall call, ActivityResult result) {
    if (call == null) return;
    if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
      call.reject("cancelled");
      return;
    }
    Uri uri = result.getData().getData();
    getContext()
        .getContentResolver()
        .takePersistableUriPermission(
            uri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
    JSObject ret = new JSObject();
    ret.put("uri", uri.toString());
    call.resolve(ret);
  }

  @PluginMethod
  public void read(PluginCall call) {
    try {
      ContentResolver resolver = getContext().getContentResolver();
      try (InputStream in = resolver.openInputStream(Uri.parse(call.getString("uri")))) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while (in != null && (n = in.read(buf)) > 0) out.write(buf, 0, n);
        JSObject ret = new JSObject();
        ret.put("content", out.toString(StandardCharsets.UTF_8.name()));
        call.resolve(ret);
      }
    } catch (Exception e) {
      call.reject(e.getMessage(), e);
    }
  }

  @PluginMethod
  public void write(PluginCall call) {
    try {
      ContentResolver resolver = getContext().getContentResolver();
      try (OutputStream out = resolver.openOutputStream(Uri.parse(call.getString("uri")), "wt")) {
        out.write(call.getString("content").getBytes(StandardCharsets.UTF_8));
      }
      call.resolve();
    } catch (Exception e) {
      call.reject(e.getMessage(), e);
    }
  }

  private int persistableFlags() {
    return Intent.FLAG_GRANT_READ_URI_PERMISSION
        | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
        | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION;
  }
}
