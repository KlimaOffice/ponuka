package sk.tms.app;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Ukladanie súborov do Stiahnuté/TMS, tlač (aj do PDF), otvorenie a zdieľanie. Volá ho tms-native.js. */
@CapacitorPlugin(name = "Tms")
public class TmsPlugin extends Plugin {

    private static final String DIR = Environment.DIRECTORY_DOWNLOADS + "/TMS/";
    private static final String BACKUPS = DIR + "Zalohy/";
    private WebView printView; // drží stránku, kým ju systém tlačí

    /** {name, mime, data (base64) alebo text, backup} -> {uri, name} */
    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name", "subor").replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_");
        String mime = call.getString("mime", "application/octet-stream"), text = call.getString("text"), data = call.getString("data", "");
        boolean backup = Boolean.TRUE.equals(call.getBoolean("backup", false));
        try {
            byte[] bytes = text != null ? text.getBytes(StandardCharsets.UTF_8) : Base64.decode(data, Base64.DEFAULT);
            Uri uri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? toDownloads(name, mime, bytes, backup) : toAppDir(name, bytes, backup);
            JSObject r = new JSObject();
            r.put("uri", uri.toString());
            r.put("name", name);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    private Uri toDownloads(String name, String mime, byte[] bytes, boolean backup) throws IOException {
        ContentResolver cr = getContext().getContentResolver();
        Uri base = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, backup ? BACKUPS : DIR);
        v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = cr.insert(base, v);
        if (uri == null) throw new IOException("Úložisko nie je dostupné.");
        try (OutputStream o = cr.openOutputStream(uri)) {
            if (o == null) throw new IOException("Úložisko nie je dostupné.");
            o.write(bytes);
        } catch (IOException e) {
            cr.delete(uri, null, null);
            throw e;
        }
        v.clear();
        v.put(MediaStore.MediaColumns.IS_PENDING, 0);
        cr.update(uri, v, null, null);
        if (backup) prune(cr, base);
        return uri;
    }

    /** Ostane 30 denných a 10 ostatných záloh. Systém appke ukáže len súbory, ktoré sama vytvorila. */
    private void prune(ContentResolver cr, Uri base) {
        int daily = 0, other = 0;
        String[] cols = { MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME };
        try (
            Cursor c = cr.query(base, cols, MediaStore.MediaColumns.RELATIVE_PATH + "=?", new String[] { BACKUPS }, MediaStore.MediaColumns.DATE_ADDED + " DESC, " + MediaStore.MediaColumns._ID + " DESC")
        ) {
            while (c != null && c.moveToNext()) {
                String n = c.getString(1);
                if (n == null || !n.startsWith("tms-")) continue;
                if (n.startsWith("tms-denna-") ? ++daily > 30 : ++other > 10) cr.delete(ContentUris.withAppendedId(base, c.getLong(0)), null, null);
            }
        }
    }

    /** Android 8 a 9: priečinok appky, aby nebolo treba povolenie na celé úložisko. */
    private Uri toAppDir(String name, byte[] bytes, boolean backup) throws IOException {
        File dir = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), backup ? "Zalohy" : "TMS");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Úložisko nie je dostupné.");
        File f = new File(dir, name);
        try (FileOutputStream o = new FileOutputStream(f)) {
            o.write(bytes);
        }
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
    }

    @PluginMethod
    public void open(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(call.getString("uri", "")), call.getString("mime", "*/*"));
        start(call, Intent.createChooser(i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Otvoriť v"));
    }

    @PluginMethod
    public void share(PluginCall call) {
        Uri uri = Uri.parse(call.getString("uri", ""));
        Intent i = new Intent(Intent.ACTION_SEND).setType(call.getString("mime", "*/*")).putExtra(Intent.EXTRA_STREAM, uri);
        i.setClipData(android.content.ClipData.newRawUri("", uri));
        start(call, Intent.createChooser(i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "Zdieľať cez"));
    }

    @PluginMethod
    public void settings(PluginCall call) {
        start(call, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName()));
    }

    private void start(PluginCall call, Intent i) {
        try {
            getActivity().startActivity(i);
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("V zariadení nie je aplikácia, ktorá to vie otvoriť.");
        }
    }

    /** {name, html}: vytlačí dokument, bez html aktuálnu stránku. V ponuke tlače je aj Uložiť ako PDF. */
    @PluginMethod
    public void print(PluginCall call) {
        String name = call.getString("name", "TMS"), html = call.getString("html");
        getActivity().runOnUiThread(() -> {
            if (html == null) {
                send(call, getBridge().getWebView(), name);
                return;
            }
            printView = new WebView(getActivity());
            printView.setWebViewClient(
                new WebViewClient() {
                    private boolean sent;

                    @Override
                    public void onPageFinished(WebView v, String url) {
                        if (sent) return;
                        sent = true;
                        send(call, v, name);
                    }
                }
            );
            printView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
        });
    }

    private void send(PluginCall call, WebView v, String name) {
        try {
            PrintManager pm = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
            pm.print(name, v.createPrintDocumentAdapter(name), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("Tlač v tomto zariadení nie je dostupná.");
        }
    }
}
