package com.lifeos.assistant.widget

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * Android NotificationListenerService for Life OS Assistant (Stage 3).
 * Lắng nghe thông báo biến động số dư từ các ứng dụng ngân hàng và ví điện tử
 * (MoMo, ZaloPay, ShopeePay, Vietcombank, Techcombank, MB Bank...) và tự động
 * gửi về Backend API để phân loại thu chi thông minh.
 */
class BankingNotificationListenerService : NotificationListenerService() {

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        super.onNotificationPosted(sbn)
        if (sbn == null) return

        val packageName = sbn.packageName ?: return
        val extras = sbn.notification?.extras ?: return

        val title = extras.getString("android.title") ?: ""
        val text = extras.getCharSequence("android.text")?.toString() ?: ""
        val fullContent = "$title $text".trim()

        if (fullContent.isEmpty()) return

        // Kiểm tra danh sách ứng dụng ngân hàng / ví điện tử tại Việt Nam
        val isTargetApp = when {
            packageName.contains("momotransfer") || fullContent.contains("momo", ignoreCase = true) -> true
            packageName.contains("zalopay") || fullContent.contains("zalopay", ignoreCase = true) -> true
            packageName.contains("airpay") || packageName.contains("shopee") -> true
            packageName.contains("vcb") || fullContent.contains("vietcombank", ignoreCase = true) -> true
            packageName.contains("techcombank") || fullContent.contains("tcb", ignoreCase = true) -> true
            packageName.contains("mbmobile") || fullContent.contains("mbbank", ignoreCase = true) -> true
            packageName.contains("tpbank") || fullContent.contains("tpb", ignoreCase = true) -> true
            else -> false
        }

        if (!isTargetApp) return

        // Gửi lên Backend API không đồng bộ (Thread riêng biệt, không block UI)
        thread {
            try {
                val prefs = getSharedPreferences(ScheduleWidgetProvider.PREFS_NAME, MODE_PRIVATE)
                val apiUrl = prefs.getString(ScheduleWidgetProvider.KEY_API_URL, null) ?: "http://10.0.2.2:4000"
                val token = prefs.getString(ScheduleWidgetProvider.KEY_TOKEN, null) ?: return@thread

                val endpoint = URL("$apiUrl/api/finance/parse-notification")
                val conn = endpoint.openConnection() as HttpURLConnection
                conn.requestMethod = "POST"
                conn.connectTimeout = 6000
                conn.readTimeout = 6000
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                conn.setRequestProperty("Authorization", "Bearer $token")

                val payload = JSONObject().apply {
                    put("text", fullContent)
                    put("packageName", packageName)
                    put("autoSave", true)
                }

                conn.outputStream.use { os ->
                    os.write(payload.toString().toByteArray(Charsets.UTF_8))
                }

                val code = conn.responseCode
                Log.d("LifeOS_Notif", "Sent banking notification to API: code=$code, app=$packageName")
                conn.disconnect()
            } catch (err: Exception) {
                Log.w("LifeOS_Notif", "Error sending notification to API: ${err.message}")
            }
        }
    }
}
