package com.kingcreation.pdfstudio;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

// checkPermissions / requestPermissions-ஐ Capacitor தரும்; இங்கே Settings திறத்தல் மட்டும்
@CapacitorPlugin(name = "ScannerPermission", permissions = { @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }) })
public class ScannerPermissionPlugin extends Plugin {
    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }
}
