package com.kingcreation.pdfstudio;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.razorpay.PaymentData;
import com.razorpay.PaymentResultWithDataListener;

public class MainActivity extends BridgeActivity implements PaymentResultWithDataListener {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScannerPermissionPlugin.class);
        registerPlugin(RazorpayPayPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onPaymentSuccess(String paymentId, PaymentData data) {
        RazorpayPayPlugin.success(data);
    }

    @Override
    public void onPaymentError(int code, String response, PaymentData data) {
        RazorpayPayPlugin.failure(code);
    }
}
