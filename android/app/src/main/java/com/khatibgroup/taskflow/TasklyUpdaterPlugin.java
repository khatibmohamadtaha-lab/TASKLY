package com.khatibgroup.taskflow;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "TasklyUpdater")
public class TasklyUpdaterPlugin extends Plugin {
    private static final long MAX_APK_BYTES = 250L * 1024L * 1024L;
    private static final int MAX_MANIFEST_BYTES = 1024 * 1024;
    private static final String APK_MIME_TYPE = "application/vnd.android.package-archive";
    private static final String SUPABASE_RELEASE_HOST = "tuwqjjvjdxatsdatcaid.supabase.co";
    private static final String[] ALLOWED_GITHUB_HOSTS = {
        "github.com",
        "release-assets.githubusercontent.com",
        "github-releases.githubusercontent.com",
        "objects.githubusercontent.com"
    };
    private final AtomicBoolean downloadInProgress = new AtomicBoolean(false);

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            JSObject result = new JSObject();
            result.put("versionCode", versionCode);
            result.put("versionName", info.versionName == null ? "" : info.versionName);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Unable to read the installed TASKLY version.", "VERSION_READ_FAILED", error);
        }
    }

    @PluginMethod
    public void fetchManifest(PluginCall call) {
        String url = call.getString("url");
        String apiKey = call.getString("apiKey");
        if (url == null || url.isEmpty()) {
            call.reject("A manifest URL is required.", "INVALID_URL");
            return;
        }
        runAsync(call, () -> {
            HttpURLConnection connection = openUpdateConnection(url, apiKey);
            try {
                int contentLength = connection.getContentLength();
                if (contentLength > MAX_MANIFEST_BYTES) {
                    throw new IOException("The update manifest is too large.");
                }
                ByteArrayOutputStream output = new ByteArrayOutputStream();
                try (InputStream input = connection.getInputStream()) {
                    byte[] buffer = new byte[8192];
                    int count;
                    while ((count = input.read(buffer)) != -1) {
                        if (output.size() + count > MAX_MANIFEST_BYTES) {
                            throw new IOException("The update manifest is too large.");
                        }
                        output.write(buffer, 0, count);
                    }
                }
                JSObject result = new JSObject();
                result.put("body", output.toString("UTF-8"));
                call.resolve(result);
            } finally {
                connection.disconnect();
            }
        }, "MANIFEST_FETCH_FAILED");
    }

    @PluginMethod
    public void downloadAndVerify(PluginCall call) {
        String url = call.getString("url");
        String expectedSha256 = call.getString("sha256");
        if (url == null || url.isEmpty() || !isValidSha256(expectedSha256)) {
            call.reject("A GitHub APK URL and a valid SHA-256 checksum are required.", "INVALID_UPDATE");
            return;
        }
        if (!downloadInProgress.compareAndSet(false, true)) {
            call.reject("An update download is already in progress.", "DOWNLOAD_IN_PROGRESS");
            return;
        }

        runAsync(call, () -> {
            File updateDirectory = new File(getContext().getCacheDir(), "updates");
            if (!updateDirectory.isDirectory() && !updateDirectory.mkdirs()) {
                throw new IOException("Unable to create the update cache directory.");
            }
            File partialFile = new File(updateDirectory, "taskly-update.apk.part");
            File verifiedFile = new File(updateDirectory, "taskly-update.apk");
            HttpURLConnection connection = null;
            try {
                connection = openUpdateConnection(url, null);
                int contentLength = connection.getContentLength();
                if (contentLength > MAX_APK_BYTES) {
                    throw new IOException("The APK exceeds the 250 MB download limit.");
                }

                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long downloadedBytes = 0;
                long lastProgressBytes = 0;
                try (
                    InputStream input = new BufferedInputStream(connection.getInputStream());
                    FileOutputStream output = new FileOutputStream(partialFile, false)
                ) {
                    byte[] buffer = new byte[64 * 1024];
                    int count;
                    while ((count = input.read(buffer)) != -1) {
                        downloadedBytes += count;
                        if (downloadedBytes > MAX_APK_BYTES) {
                            throw new IOException("The APK exceeds the 250 MB download limit.");
                        }
                        output.write(buffer, 0, count);
                        digest.update(buffer, 0, count);
                        if (downloadedBytes - lastProgressBytes >= 128 * 1024) {
                            notifyDownloadProgress(downloadedBytes, contentLength);
                            lastProgressBytes = downloadedBytes;
                        }
                    }
                    output.getFD().sync();
                }

                if (downloadedBytes == 0) {
                    throw new IOException("The downloaded APK is empty.");
                }
                String actualSha256 = toHex(digest.digest());
                if (!MessageDigest.isEqual(
                    actualSha256.getBytes("US-ASCII"),
                    expectedSha256.toLowerCase(Locale.ROOT).getBytes("US-ASCII")
                )) {
                    throw new IOException("SHA-256 verification failed. The APK was discarded.");
                }
                if (verifiedFile.exists() && !verifiedFile.delete()) {
                    throw new IOException("Unable to replace the previous cached update.");
                }
                if (!partialFile.renameTo(verifiedFile)) {
                    throw new IOException("Unable to finalize the verified APK.");
                }

                notifyDownloadProgress(downloadedBytes, downloadedBytes);
                JSObject result = new JSObject();
                result.put("sha256", actualSha256);
                result.put("sizeBytes", downloadedBytes);
                call.resolve(result);
            } catch (NoSuchAlgorithmException error) {
                throw new IOException("SHA-256 is unavailable on this Android device.", error);
            } finally {
                if (connection != null) connection.disconnect();
                if (partialFile.exists() && !partialFile.delete()) {
                    android.util.Log.w("TasklyUpdater", "Could not remove the partial update APK.");
                }
                downloadInProgress.set(false);
            }
        }, "APK_DOWNLOAD_FAILED");
    }

    @PluginMethod
    public void isInstallAllowed(PluginCall call) {
        call.resolve(new JSObject().put("allowed", canRequestApkInstall()));
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.resolve();
            return;
        }
        try {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException error) {
            call.reject("Android could not open the app-install permission settings.", "INSTALL_SETTINGS_UNAVAILABLE", error);
        }
    }

    @PluginMethod
    public void installVerifiedApk(PluginCall call) {
        String expectedSha256 = call.getString("sha256");
        if (!isValidSha256(expectedSha256)) {
            call.reject("A valid SHA-256 checksum is required before installation.", "INVALID_CHECKSUM");
            return;
        }
        if (!canRequestApkInstall()) {
            call.resolve(new JSObject().put("permissionRequired", true));
            return;
        }

        File apkFile = new File(new File(getContext().getCacheDir(), "updates"), "taskly-update.apk");
        try {
            if (!apkFile.isFile() || apkFile.length() == 0) {
                call.reject("Download and verify the update before installing it.", "VERIFIED_APK_MISSING");
                return;
            }
            String actualSha256 = sha256File(apkFile);
            if (!MessageDigest.isEqual(
                actualSha256.getBytes("US-ASCII"),
                expectedSha256.toLowerCase(Locale.ROOT).getBytes("US-ASCII")
            )) {
                call.reject("The cached APK no longer matches the verified release checksum.", "CHECKSUM_MISMATCH");
                return;
            }

            Uri apkUri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apkFile
            );
            Intent installer = new Intent(Intent.ACTION_VIEW);
            installer.setDataAndType(apkUri, APK_MIME_TYPE);
            installer.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(installer);
            call.resolve(new JSObject().put("permissionRequired", false));
        } catch (ActivityNotFoundException error) {
            call.reject("Android could not open a package installer for this APK.", "INSTALLER_UNAVAILABLE", error);
        } catch (IOException error) {
            call.reject(error.getMessage(), "INSTALL_VERIFICATION_FAILED", error);
        }
    }

    private void runAsync(PluginCall call, AsyncAction action, String errorCode) {
        Thread worker = new Thread(() -> {
            try {
                action.run();
            } catch (Exception error) {
                call.reject(error.getMessage() == null ? "The update operation failed." : error.getMessage(), errorCode, error);
            }
        }, "taskly-update");
        worker.start();
    }

    private HttpURLConnection openUpdateConnection(String rawUrl, String apiKey) throws IOException {
        URL current = new URL(rawUrl);
        for (int redirects = 0; redirects <= 5; redirects++) {
            requireAllowedUpdateUrl(current);
            HttpURLConnection connection = (HttpURLConnection) current.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(30000);
            connection.setRequestProperty("User-Agent", "TASKLY-Android-Updater");
            if (apiKey != null && !apiKey.isEmpty()) connection.setRequestProperty("apikey", apiKey);
            connection.setRequestProperty("Accept-Encoding", "identity");
            int status = connection.getResponseCode();
            if (status >= 300 && status < 400) {
                String location = connection.getHeaderField("Location");
                connection.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IOException("GitHub returned a redirect without a destination.");
                }
                current = new URL(current, location);
                continue;
            }
            if (status != HttpURLConnection.HTTP_OK) {
                connection.disconnect();
                throw new IOException("GitHub returned HTTP " + status + ".");
            }
            requireAllowedUpdateUrl(connection.getURL());
            return connection;
        }
        throw new IOException("The GitHub download redirected too many times.");
    }

    private void requireAllowedUpdateUrl(URL url) throws IOException {
        if (
            !"https".equalsIgnoreCase(url.getProtocol()) ||
            (url.getPort() != -1 && url.getPort() != 443) ||
            url.getUserInfo() != null
        ) {
            throw new IOException("Only HTTPS GitHub release URLs are allowed.");
        }
        String host = url.getHost().toLowerCase(Locale.ROOT);
        if (SUPABASE_RELEASE_HOST.equals(host)) return;
        for (String allowedHost : ALLOWED_GITHUB_HOSTS) {
            if (allowedHost.equals(host)) return;
        }
        throw new IOException("The update URL redirected outside the allowed GitHub release hosts.");
    }

    private boolean canRequestApkInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
            getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void notifyDownloadProgress(long downloadedBytes, long totalBytes) {
        int percent = totalBytes > 0
            ? (int) Math.min(99, (downloadedBytes * 100L) / totalBytes)
            : -1;
        JSObject progress = new JSObject();
        progress.put("downloadedBytes", downloadedBytes);
        progress.put("totalBytes", Math.max(0, totalBytes));
        progress.put("percent", percent);
        notifyListeners("downloadProgress", progress);
    }

    private String sha256File(File file) throws IOException {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream input = new BufferedInputStream(new FileInputStream(file))) {
                byte[] buffer = new byte[64 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
            }
            return toHex(digest.digest());
        } catch (NoSuchAlgorithmException error) {
            throw new IOException("SHA-256 is unavailable on this Android device.", error);
        }
    }

    private String toHex(byte[] bytes) {
        StringBuilder output = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) output.append(String.format(Locale.ROOT, "%02x", value & 0xff));
        return output.toString();
    }

    private boolean isValidSha256(String value) {
        return value != null && value.matches("(?i)[a-f0-9]{64}");
    }

    private interface AsyncAction {
        void run() throws Exception;
    }
}
