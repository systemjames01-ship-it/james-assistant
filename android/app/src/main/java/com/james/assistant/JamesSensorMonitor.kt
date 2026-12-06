package com.james.assistant

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import java.util.Locale

/** Opt-in local sensor diagnostics. Values remain on-device and are never uploaded. */
class JamesSensorMonitor(context: Context, private val onReadout: (String) -> Unit) : SensorEventListener {
    private val manager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val latest = linkedMapOf<Int, FloatArray>()
    private val sensors = listOf(
        Sensor.TYPE_ACCELEROMETER to "Acelerômetro",
        Sensor.TYPE_GYROSCOPE to "Giroscópio",
        Sensor.TYPE_MAGNETIC_FIELD to "Campo magnético",
        Sensor.TYPE_LIGHT to "Luminosidade",
        Sensor.TYPE_PROXIMITY to "Proximidade",
        Sensor.TYPE_PRESSURE to "Pressão"
    )
    private var active = false

    fun available(): List<String> = sensors.mapNotNull { (type, name) ->
        if (manager.getDefaultSensor(type) != null) name else null
    }

    fun start(): Int {
        if (active) return available().size
        active = true
        latest.clear()
        sensors.forEach { (type, _) ->
            manager.getDefaultSensor(type)?.let { manager.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
        }
        publish()
        return available().size
    }

    fun stop() {
        if (!active) return
        active = false
        manager.unregisterListener(this)
        publish()
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!active) return
        latest[event.sensor.type] = event.values.copyOf()
        publish()
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    private fun publish() {
        val out = StringBuilder()
        sensors.forEach { (type, name) ->
            val values = latest[type]
            if (values != null) {
                out.append(name).append(": ")
                out.append(values.joinToString(" · ") { String.format(Locale.US, "%.2f", it) })
                out.append(if (type == Sensor.TYPE_LIGHT) " lx" else if (type == Sensor.TYPE_PROXIMITY) " cm" else "")
                out.append('\n')
            }
        }
        if (!active) out.append("Sensores em pausa.")
        else if (out.isEmpty()) out.append("Aguardando leituras dos sensores…")
        onReadout(out.toString().trim())
    }
}
