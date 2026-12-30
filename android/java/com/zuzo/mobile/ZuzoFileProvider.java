package com.zuzo.mobile;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

public class ZuzoFileProvider extends ContentProvider {
    private static final String AUTHORITY_SUFFIX = ".files";

    public static String authority(Context ctx) {
        return ctx.getPackageName() + AUTHORITY_SUFFIX;
    }

    public static Uri getUriForFile(Context ctx, File file) {
        File base = ctx.getCacheDir();
        String basePath = base.getAbsolutePath();
        String path = file.getAbsolutePath();
        String rel = path.startsWith(basePath) ? path.substring(basePath.length()) : "/" + file.getName();
        rel = rel.replace('\\', '/');
        while (rel.startsWith("/")) rel = rel.substring(1);
        return Uri.parse("content://" + authority(ctx) + "/" + rel);
    }

    private File resolve(Uri uri) throws FileNotFoundException {
        String path = uri.getPath();
        if (path == null) throw new FileNotFoundException("no path");
        while (path.startsWith("/")) path = path.substring(1);
        if (path.contains("..")) throw new FileNotFoundException("bad path");
        Context ctx = getContext();
        if (ctx == null) throw new FileNotFoundException("no context");
        File base = ctx.getCacheDir();
        File file = new File(base, path);
        try {
            String canonical = file.getCanonicalPath();
            if (!canonical.startsWith(base.getCanonicalPath() + File.separator)) {
                throw new FileNotFoundException("outside cache");
            }
        } catch (java.io.IOException e) {
            throw new FileNotFoundException("bad path");
        }
        return file;
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File file = resolve(uri);
        File parent = file.getParentFile();
        if (parent != null && !parent.exists()) parent.mkdirs();
        int flags;
        if (mode != null && (mode.contains("w") || mode.contains("t"))) {
            flags = ParcelFileDescriptor.MODE_WRITE_ONLY | ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE;
        } else {
            flags = ParcelFileDescriptor.MODE_READ_ONLY;
        }
        return ParcelFileDescriptor.open(file, flags);
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] selectionArgs, String sortOrder) {
        try {
            File file = resolve(uri);
            String[] cols = projection != null ? projection : new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
            MatrixCursor cursor = new MatrixCursor(cols, 1);
            Object[] row = new Object[cols.length];
            for (int i = 0; i < cols.length; i++) {
                if (OpenableColumns.DISPLAY_NAME.equals(cols[i])) row[i] = file.getName();
                else if (OpenableColumns.SIZE.equals(cols[i])) row[i] = file.exists() ? file.length() : 0L;
                else row[i] = null;
            }
            cursor.addRow(row);
            return cursor;
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public String getType(Uri uri) {
        String p = uri.getPath();
        if (p != null && p.toLowerCase().endsWith(".png")) return "image/png";
        return "image/jpeg";
    }

    @Override
    public Uri insert(Uri uri, ContentValues values) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] selectionArgs) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues values, String selection, String[] selectionArgs) {
        return 0;
    }
}
