package com.lifeos.assistant.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.lifeos.assistant.R
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

class ScheduleWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateWidgetAsync(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_REFRESH) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, ScheduleWidgetProvider::class.java))
            onUpdate(context, manager, ids)
        }
    }

    companion object {
        const val PREFS_NAME = "life_os_widget_prefs"
        const val KEY_API_URL = "api_url"
        const val KEY_TOKEN = "auth_token"
        const val ACTION_REFRESH = "com.lifeos.assistant.WIDGET_REFRESH"

        fun updateWidgetAsync(context: Context, manager: AppWidgetManager, widgetId: Int) {
            val views = RemoteViews(context.packageName, R.layout.widget_schedule_layout)
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val apiUrl = prefs.getString(KEY_API_URL, "http://10.0.2.2:4000") ?: "http://10.0.2.2:4000"
            val token = prefs.getString(KEY_TOKEN, "") ?: ""

            val refreshIntent = Intent(context, ScheduleWidgetProvider::class.java).apply {
                action = ACTION_REFRESH
            }
            val pendingRefresh = PendingIntent.getBroadcast(
                context,
                0,
                refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_refresh_btn, pendingRefresh)

            if (token.isBlank()) {
                views.setTextViewText(R.id.widget_weather_text, "Chưa đăng nhập")
                views.setTextViewText(R.id.widget_schedule_list, "Mở ứng dụng Life OS để đăng nhập và đồng bộ.")
                manager.updateAppWidget(widgetId, views)
                return
            }

            thread {
                try {
                    val url = URL("$apiUrl/api/schedules/widget-summary")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 5000
                        readTimeout = 5000
                        setRequestProperty("Authorization", "Bearer $token")
                    }

                    if (conn.responseCode == 200) {
                        val body = conn.inputStream.bufferedReader().use { it.readText() }
                        val json = JSONObject(body)
                        val weather = json.optJSONObject("weather")
                        val weatherStr = if (weather != null) {
                            "${weather.optDouble("tempC", 0.0).toInt()}°C • ${weather.optString("city")}"
                        } else {
                            "Thời tiết --"
                        }

                        val upcoming = json.optJSONArray("upcoming")
                        val lines = StringBuilder()
                        if (upcoming != null && upcoming.length() > 0) {
                            for (i in 0 until upcoming.length()) {
                                val item = upcoming.getJSONObject(i)
                                val timeStr = item.optString("startTime").take(16).replace("T", " ")
                                lines.append("• ").append(item.optString("title")).append(" (").append(timeStr).append(")\n")
                            }
                        } else {
                            lines.append("Không có lịch hẹn sắp tới.")
                        }

                        views.setTextViewText(R.id.widget_weather_text, weatherStr)
                        views.setTextViewText(R.id.widget_schedule_list, lines.toString().trim())
                    } else {
                        views.setTextViewText(R.id.widget_schedule_list, "Không thể tải lịch (HTTP ${conn.responseCode})")
                    }
                } catch (e: Exception) {
                    views.setTextViewText(R.id.widget_schedule_list, "Mất kết nối máy chủ Life OS")
                }
                manager.updateAppWidget(widgetId, views)
            }
        }
    }
}
