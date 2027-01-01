package com.kingcreation.pdfstudio;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;
import org.json.JSONObject;

// App-க்குள்ளேயே Razorpay checkout (GPay, PhonePe போன்ற UPI apps உட்பட)
@CapacitorPlugin(name = "RazorpayPay")
public class RazorpayPayPlugin extends Plugin {
    private static PluginCall pending;

    @PluginMethod
    public void open(PluginCall call) {
        pending = call;
        try {
            Checkout checkout = new Checkout();
            checkout.setKeyID(call.getString("key"));
            JSONObject options = new JSONObject();
            options.put("name", "King PDF Studio");
            options.put("description", "King PDF Premium - 30 days");
            options.put("order_id", call.getString("orderId"));
            options.put("amount", call.getInt("amount"));
            options.put("currency", "INR");
            options.put("prefill", new JSONObject().put("email", call.getString("email")));
            options.put("theme", new JSONObject().put("color", "#0f4c4a"));
            checkout.open(getActivity(), options);
        } catch (Exception e) {
            pending = null;
            call.reject("FAILED");
        }
    }

    static void success(PaymentData data) {
        if (pending == null) return;
        JSObject out = new JSObject();
        out.put("razorpay_payment_id", data.getPaymentId());
        out.put("razorpay_order_id", data.getOrderId());
        out.put("razorpay_signature", data.getSignature());
        pending.resolve(out);
        pending = null;
    }

    static void failure(int code) {
        if (pending == null) return;
        pending.reject(code == Checkout.PAYMENT_CANCELED ? "CANCELLED" : "FAILED");
        pending = null;
    }
}
