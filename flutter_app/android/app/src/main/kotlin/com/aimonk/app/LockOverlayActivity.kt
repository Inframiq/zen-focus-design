package com.aimonk.app

import android.app.Activity
import android.content.Context
import android.content.SharedPreferences
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.WindowManager
import android.widget.*

/**
 * Full-screen activity shown when the user opens a locked app.
 * Launched by LockAccessibilityService.
 * Displays: lock icon, app name, countdown, "Go Back" and "Unlock Early" buttons.
 */
class LockOverlayActivity : Activity() {

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var timerText: TextView
    private lateinit var prefs: SharedPreferences
    private var endsAtMs = 0L

    private val tickRunnable = object : Runnable {
        override fun run() {
            val remaining = ((endsAtMs - System.currentTimeMillis()) / 1000).coerceAtLeast(0)
            if (remaining <= 0) {
                finish()
                return
            }
            val m = remaining / 60
            val s = remaining % 60
            timerText.text = "%02d:%02d".format(m, s)
            handler.postDelayed(this, 1000)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Full screen, shown above other apps
        window.setFlags(
            WindowManager.LayoutParams.FLAG_FULLSCREEN or
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
            WindowManager.LayoutParams.FLAG_FULLSCREEN or
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
        )

        prefs   = getSharedPreferences("aimonk_lock", Context.MODE_PRIVATE)
        endsAtMs = intent.getLongExtra("ends_at_ms", prefs.getLong("aimonk_lock_ends_at", 0L))
        val blockedPkg = intent.getStringExtra("blocked_package") ?: "this app"

        // ── Build layout programmatically (no XML needed) ──────────────────
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity     = Gravity.CENTER
            setBackgroundColor(0xFF0F1535.toInt())   // deep indigo
            setPadding(80, 0, 80, 0)
        }

        // Lock icon (using text emoji for simplicity)
        root.addView(TextView(this).apply {
            text     = "🔒"
            textSize = 56f
            gravity  = Gravity.CENTER
        })

        root.addView(Space(this).apply { minimumHeight = 32 })

        // Title
        root.addView(TextView(this).apply {
            text      = "App Locked"
            textSize  = 26f
            setTextColor(0xFFFFFFFF.toInt())
            gravity   = Gravity.CENTER
            typeface  = android.graphics.Typeface.create("serif", android.graphics.Typeface.BOLD)
        })

        root.addView(Space(this).apply { minimumHeight = 12 })

        // Subtitle
        root.addView(TextView(this).apply {
            text      = "Your focus lock is active.\nCome back when the time is up."
            textSize  = 14f
            setTextColor(0x99FFFFFF.toInt())
            gravity   = Gravity.CENTER
            textAlignment = android.view.View.TEXT_ALIGNMENT_CENTER
        })

        root.addView(Space(this).apply { minimumHeight = 48 })

        // Countdown
        timerText = TextView(this).apply {
            text      = "--:--"
            textSize  = 52f
            setTextColor(0xFFFFFFFF.toInt())
            gravity   = Gravity.CENTER
            typeface  = android.graphics.Typeface.MONOSPACE
        }
        root.addView(timerText)

        root.addView(Space(this).apply { minimumHeight = 16 })

        // Remaining label
        root.addView(TextView(this).apply {
            text      = "remaining"
            textSize  = 13f
            setTextColor(0x66FFFFFF.toInt())
            gravity   = Gravity.CENTER
        })

        root.addView(Space(this).apply { minimumHeight = 64 })

        // "Go Back" button — sends user to home screen (doesn't unlock)
        root.addView(Button(this).apply {
            text            = "Go Back"
            textSize        = 15f
            setTextColor(0xFFFFFFFF.toInt())
            setBackgroundColor(0xFF2D3590.toInt())
            setPadding(0, 24, 0, 24)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).also { it.bottomMargin = 16 }
            setOnClickListener {
                // Navigate to home screen — closes the locked app
                val home = android.content.Intent(android.content.Intent.ACTION_MAIN).apply {
                    addCategory(android.content.Intent.CATEGORY_HOME)
                    flags = android.content.Intent.FLAG_ACTIVITY_NEW_TASK
                }
                startActivity(home)
                finish()
            }
        })

        // "Unlock Early" — requires reason, clears SharedPreferences
        root.addView(TextView(this).apply {
            text             = "Unlock Early"
            textSize         = 13f
            setTextColor(0x55FFFFFF.toInt())
            gravity          = Gravity.CENTER
            paintFlags       = paintFlags or android.graphics.Paint.UNDERLINE_TEXT_FLAG
            setPadding(0, 8, 0, 8)
            setOnClickListener { showUnlockDialog() }
        })

        setContentView(root)

        // Start countdown
        handler.post(tickRunnable)
    }

    private fun showUnlockDialog() {
        val input = EditText(this).apply {
            hint     = "Why do you need to unlock?"
            textSize = 14f
            setPadding(32, 24, 32, 24)
        }
        android.app.AlertDialog.Builder(this)
            .setTitle("Unlock Early?")
            .setMessage("The monk will remember this.")
            .setView(input)
            .setPositiveButton("Unlock") { _, _ ->
                clearLock()
                finish()
            }
            .setNegativeButton("Stay Locked", null)
            .show()
    }

    private fun clearLock() {
        prefs.edit()
            .remove("aimonk_locked_apps")
            .remove("aimonk_lock_ends_at")
            .apply()
    }

    override fun onDestroy() {
        handler.removeCallbacks(tickRunnable)
        super.onDestroy()
    }

    // Prevent back button from dismissing the lock
    override fun onBackPressed() {
        val home = android.content.Intent(android.content.Intent.ACTION_MAIN).apply {
            addCategory(android.content.Intent.CATEGORY_HOME)
            flags = android.content.Intent.FLAG_ACTIVITY_NEW_TASK
        }
        startActivity(home)
    }
}
