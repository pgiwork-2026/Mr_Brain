package com.mrbrain.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.widget.RemoteViews;
import com.mrbrain.quizapp.R;
import org.json.JSONObject;

public class MrBrainWidgetProvider extends AppWidgetProvider {
    public static final String PREFS_NAME = "mrbrain_widget_prefs";
    public static final String KEY_WIDGET_DATA = "widget_data";

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, MrBrainWidgetProvider.class));
        for (int appWidgetId : ids) {
            updateAppWidget(context, manager, appWidgetId);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId,
        Bundle newOptions
    ) {
        updateAppWidget(context, appWidgetManager, appWidgetId);
    }

    private static PendingIntent deepLinkIntent(Context context, String url, int requestCode) {
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        intent.setPackage(context.getPackageName());
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void updateAppWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        Bundle options = manager.getAppWidgetOptions(appWidgetId);
        int minWidth = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 110);
        boolean isMedium = minWidth >= 220;

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_WIDGET_DATA, "{}");

        boolean signedIn = false;
        int latestScore = 0;
        int total = 10;
        int stars = 0;
        String category = "Ready to play!";

        try {
            JSONObject obj = new JSONObject(raw);
            signedIn = obj.optBoolean("signedIn", false);
            latestScore = obj.optInt("latestScore", 0);
            total = obj.optInt("total", 10);
            stars = obj.optInt("stars", 0);
            String cat = obj.optString("category", "");
            if (!cat.isEmpty()) category = cat;
        } catch (Exception ignored) {
        }

        RemoteViews views;
        if (isMedium) {
            views = new RemoteViews(context.getPackageName(), R.layout.widget_mrbrain_medium);
            if (!signedIn) {
                views.setTextViewText(R.id.widget_medium_score, "Sign in to play");
                views.setTextViewText(R.id.widget_medium_category, "Tap to open Mr.Brain");
            } else {
                StringBuilder starStr = new StringBuilder();
                for (int i = 0; i < Math.min(3, Math.max(0, stars)); i++) {
                    starStr.append("★");
                }
                views.setTextViewText(R.id.widget_medium_score, latestScore + " / " + total + " " + starStr);
                views.setTextViewText(R.id.widget_medium_category, category);
            }
            views.setOnClickPendingIntent(R.id.widget_medium_root, deepLinkIntent(context, "mrbrain://home", 1));
            views.setOnClickPendingIntent(R.id.widget_btn_start_quiz, deepLinkIntent(context, "mrbrain://quiz", 2));
            views.setOnClickPendingIntent(R.id.widget_btn_history, deepLinkIntent(context, "mrbrain://history", 3));
        } else {
            views = new RemoteViews(context.getPackageName(), R.layout.widget_mrbrain_small);
            views.setTextViewText(R.id.widget_small_status, signedIn ? "Mr.Brain" : "Sign in to play");
            views.setOnClickPendingIntent(R.id.widget_small_root, deepLinkIntent(context, "mrbrain://home", 4));
            views.setOnClickPendingIntent(R.id.widget_small_play_btn, deepLinkIntent(context, "mrbrain://quiz", 5));
        }

        manager.updateAppWidget(appWidgetId, views);
    }
}
