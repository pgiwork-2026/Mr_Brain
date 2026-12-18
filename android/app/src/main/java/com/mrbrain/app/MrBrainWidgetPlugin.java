package com.mrbrain.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "MrBrainWidget")
public class MrBrainWidgetPlugin extends Plugin {
    @PluginMethod
    public void updateWidgetData(PluginCall call) {
        String json = call.getString("json", "{}");
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(
            MrBrainWidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit().putString(MrBrainWidgetProvider.KEY_WIDGET_DATA, json).apply();
        MrBrainWidgetProvider.updateAllWidgets(context);
        call.resolve();
    }
}
