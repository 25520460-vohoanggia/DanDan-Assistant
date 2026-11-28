package com.lifeos.assistant.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class WidgetBridgeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "WidgetBridge"

    @ReactMethod
    fun syncConfig(apiUrl: String, token: String) {
        val prefs = reactContext.getSharedPreferences(ScheduleWidgetProvider.PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(ScheduleWidgetProvider.KEY_API_URL, apiUrl)
            .putString(ScheduleWidgetProvider.KEY_TOKEN, token)
            .apply()
        triggerWidgetUpdate()
    }

    @ReactMethod
    fun triggerWidgetUpdate() {
        val manager = AppWidgetManager.getInstance(reactContext)
        val ids = manager.getAppWidgetIds(ComponentName(reactContext, ScheduleWidgetProvider::class.java))
        if (ids.isNotEmpty()) {
            for (id in ids) {
                ScheduleWidgetProvider.updateWidgetAsync(reactContext, manager, id)
            }
        }
    }
}

class WidgetBridgePackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(WidgetBridgeModule(reactContext))

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
