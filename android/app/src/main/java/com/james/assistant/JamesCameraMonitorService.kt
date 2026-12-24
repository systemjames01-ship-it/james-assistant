package com.james.assistant

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.ImageFormat
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CaptureRequest
import android.media.ImageReader
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.SystemClock
import android.os.PowerManager
import android.view.Surface
import androidx.core.app.NotificationCompat
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Explicitly started, user-visible camera monitor. Motion analysis is local only;
 * no frames, images, or audio are uploaded. A persistent notification exposes Stop.
 */
class JamesCameraMonitorService : Service() {
    companion object {
        const val ACTION_START = "com.james.assistant.CAMERA_MONITOR_START"
        const val ACTION_STOP = "com.james.assistant.CAMERA_MONITOR_STOP"
        private const val CHANNEL = "james_camera_monitor"
        private const val NOTIFICATION_ID = 9301
    }

    private val running = AtomicBoolean(false)
    private var thread: HandlerThread? = null
    private var handler: Handler? = null
    private var camera: CameraDevice? = null
    private var session: CameraCaptureSession? = null
    private var reader: ImageReader? = null
    private var previous: ByteArray? = null
    private var lastAlertAt = 0L
    private var lastMotionRatio = 0f
    private var cpuWakeLock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopMonitor()
            stopSelf()
            return START_NOT_STICKY
        }
        if (checkSelfPermission(android.Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (running.compareAndSet(false, true)) {
            val notification = notification("Monitoramento ativo · análise local")
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA)
            } else {
                startForeground(NOTIFICATION_ID, notification)
            }
            acquireCpuWakeLock()
            openCamera()
        }
        return START_NOT_STICKY
    }

    private fun acquireCpuWakeLock() {
        try {
            val power = getSystemService(PowerManager::class.java)
            cpuWakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "JamesCameraMonitor:CPU").also {
                it.setReferenceCounted(false)
                if (!it.isHeld) it.acquire(8 * 60 * 60 * 1000L)
            }
        } catch (_: Exception) {
            // Camera may still operate while the system is awake; the persistent
            // notification remains the user-visible indicator of monitoring.
        }
    }

    private fun createChannel() {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel(CHANNEL, "Monitoramento do Jâmes", NotificationManager.IMPORTANCE_DEFAULT))
    }

    private fun notification(message: String, ongoing: Boolean = true): Notification {
        val stopIntent = Intent(this, JamesCameraMonitorStopReceiver::class.java)
        val stopPending = PendingIntent.getBroadcast(this, 9302, stopIntent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val launch = packageManager.getLaunchIntentForPackage(packageName)
        val openPending = launch?.let { PendingIntent.getActivity(this, 9303, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE) }
        return NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_camera)
            .setContentTitle("Jâmes · câmera de segurança")
            .setContentText(message)
            .setOngoing(ongoing)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setContentIntent(openPending)
            .addAction(android.R.drawable.ic_media_pause, "Parar câmera", stopPending)
            .build()
    }

    private fun openCamera() {
        try {
            val manager = getSystemService(Context.CAMERA_SERVICE) as CameraManager
            val cameraId = manager.cameraIdList.firstOrNull { id ->
                manager.getCameraCharacteristics(id).get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
            } ?: manager.cameraIdList.firstOrNull() ?: throw IllegalStateException("Nenhuma câmera disponível.")
            val map = manager.getCameraCharacteristics(cameraId).get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)
                ?: throw IllegalStateException("Fluxo de câmera indisponível.")
            val size = map.getOutputSizes(ImageFormat.YUV_420_888)?.minByOrNull { kotlin.math.abs(it.width * it.height - 320 * 240) }
                ?: throw IllegalStateException("Formato de câmera incompatível.")
            thread = HandlerThread("JamesCameraMonitor").also { it.start() }
            handler = Handler(thread!!.looper)
            reader = ImageReader.newInstance(size.width, size.height, ImageFormat.YUV_420_888, 2).also { source ->
                source.setOnImageAvailableListener({ images ->
                    val image = images.acquireLatestImage() ?: return@setOnImageAvailableListener
                    image.use {
                        val plane = it.planes[0]
                        val buffer = plane.buffer
                        val sample = ByteArray(256)
                        val rowStride = plane.rowStride
                        val pixelStride = plane.pixelStride
                        var index = 0
                        for (gy in 0 until 16) for (gx in 0 until 16) {
                            val pos = (gy * it.height / 16) * rowStride + (gx * it.width / 16) * pixelStride
                            if (pos < buffer.limit()) sample[index++] = buffer.get(pos)
                        }
                        analyze(sample)
                    }
                }, handler)
            }
            manager.openCamera(cameraId, object : CameraDevice.StateCallback() {
                override fun onOpened(device: CameraDevice) {
                    if (!running.get()) { device.close(); return }
                    camera = device
                    val surface: Surface = reader?.surface ?: return
                    device.createCaptureSession(listOf(surface), object : CameraCaptureSession.StateCallback() {
                        override fun onConfigured(configured: CameraCaptureSession) {
                            if (!running.get()) { configured.close(); return }
                            session = configured
                            val request = device.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
                                addTarget(surface)
                                set(CaptureRequest.CONTROL_MODE, CaptureRequest.CONTROL_MODE_AUTO)
                            }.build()
                            configured.setRepeatingRequest(request, null, handler)
                            getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification("Monitoramento ativo · detecção local de movimento"))
                        }
                        override fun onConfigureFailed(configured: CameraCaptureSession) { fail("Não foi possível configurar a câmera.") }
                    }, handler)
                }
                override fun onDisconnected(device: CameraDevice) { device.close(); fail("Câmera desconectada.") }
                override fun onError(device: CameraDevice, error: Int) { device.close(); fail("Erro da câmera: $error") }
            }, handler)
        } catch (error: Exception) {
            fail(error.message ?: "Falha ao iniciar câmera.")
        }
    }

    private fun analyze(frame: ByteArray) {
        val old = previous
        previous = frame
        if (old == null || old.size != frame.size) return
        var changed = 0
        for (i in frame.indices) {
            if (kotlin.math.abs((frame[i].toInt() and 255) - (old[i].toInt() and 255)) > 24) changed++
        }
        lastMotionRatio = changed.toFloat() / frame.size
        val now = SystemClock.elapsedRealtime()
        if (lastMotionRatio > .18f && now - lastAlertAt > 15_000) {
            lastAlertAt = now
            val alert = NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("Jâmes · movimento detectado")
                .setContentText("Alteração visual relevante detectada pela câmera local.")
                .setAutoCancel(true)
                .build()
            getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID + 1, alert)
        }
    }

    private fun fail(message: String) {
        stopMonitor()
        getSystemService(NotificationManager::class.java).notify(NOTIFICATION_ID, notification(message, false))
        stopSelf()
    }

    private fun stopMonitor() {
        if (!running.getAndSet(false)) return
        try { session?.stopRepeating(); session?.abortCaptures(); session?.close() } catch (_: Exception) { }
        session = null
        try { camera?.close() } catch (_: Exception) { }
        camera = null
        try { reader?.setOnImageAvailableListener(null, null); reader?.close() } catch (_: Exception) { }
        reader = null
        previous = null
        thread?.quitSafely()
        thread = null
        handler = null
        try { if (cpuWakeLock?.isHeld == true) cpuWakeLock?.release() } catch (_: Exception) { }
        cpuWakeLock = null
        stopForeground(STOP_FOREGROUND_REMOVE)
    }

    override fun onDestroy() {
        stopMonitor()
        super.onDestroy()
    }
}
