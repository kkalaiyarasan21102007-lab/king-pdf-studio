package com.kingcreation.pdfstudio;

import com.amazon.device.iap.PurchasingListener;
import com.amazon.device.iap.PurchasingService;
import com.amazon.device.iap.model.FulfillmentResult;
import com.amazon.device.iap.model.ProductDataResponse;
import com.amazon.device.iap.model.PurchaseResponse;
import com.amazon.device.iap.model.PurchaseUpdatesResponse;
import com.amazon.device.iap.model.Receipt;
import com.amazon.device.iap.model.UserDataResponse;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AmazonIap")
public class AmazonIapPlugin extends Plugin implements PurchasingListener {
    private PluginCall buying;
    private PluginCall restoring;
    private JSArray restored;

    @Override
    public void load() {
        PurchasingService.registerListener(getContext().getApplicationContext(), this);
        PurchasingService.enablePendingPurchases();
    }

    @PluginMethod
    public void purchase(PluginCall call) {
        String sku = call.getString("sku");
        if (sku == null) { call.reject("NO_SKU"); return; }
        buying = call;
        PurchasingService.purchase(sku);
    }

    @PluginMethod
    public void restore(PluginCall call) {
        restoring = call;
        restored = new JSArray();
        PurchasingService.getPurchaseUpdates(true);
    }

    @PluginMethod
    public void fulfill(PluginCall call) {
        PurchasingService.notifyFulfillment(call.getString("receiptId"), FulfillmentResult.FULFILLED);
        call.resolve();
    }

    @Override
    public void onPurchaseResponse(PurchaseResponse response) {
        if (buying == null) return;
        PluginCall call = buying;
        buying = null;
        if (response.getRequestStatus() != PurchaseResponse.RequestStatus.SUCCESSFUL) {
            call.reject(response.getRequestStatus().toString());
            return;
        }
        JSObject out = new JSObject();
        out.put("userId", response.getUserData().getUserId());
        out.put("receiptId", response.getReceipt().getReceiptId());
        call.resolve(out);
    }

    @Override
    public void onPurchaseUpdatesResponse(PurchaseUpdatesResponse response) {
        if (restoring == null) return;
        if (response.getRequestStatus() != PurchaseUpdatesResponse.RequestStatus.SUCCESSFUL) {
            restoring.reject(response.getRequestStatus().toString());
            restoring = null;
            return;
        }
        for (Receipt receipt : response.getReceipts()) restored.put(receipt.getReceiptId());
        if (response.hasMore()) { PurchasingService.getPurchaseUpdates(false); return; }
        JSObject out = new JSObject();
        out.put("userId", response.getUserData().getUserId());
        out.put("receiptIds", restored);
        restoring.resolve(out);
        restoring = null;
    }

    @Override public void onUserDataResponse(UserDataResponse response) { }
    @Override public void onProductDataResponse(ProductDataResponse response) { }
}
