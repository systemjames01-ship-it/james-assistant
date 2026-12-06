package com.james.assistant

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Stops the camera monitor from its persistent notification action. */
class JamesCameraMonitorStopReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        context.stopService(Intent(context, JamesCameraMonitorService::class.java))
    }
}
