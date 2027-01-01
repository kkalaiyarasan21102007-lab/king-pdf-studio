package com.kingcreation.pdfstudio;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScannerPermissionPlugin.class);
        registerPlugin(AmazonIapPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
