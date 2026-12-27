package com.zenfocus.app

import android.os.Build
import android.os.Bundle
import android.util.Log

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import expo.modules.ReactActivityDelegateWrapper
import expo.modules.splashscreen.SplashScreenManager
import com.zenfocus.R
import com.zenfocus.BuildConfig

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Keeps the launch screen up until JS calls SplashScreen.hideAsync(), then
    // switches to AppTheme (postSplashScreenTheme in styles.xml).
    holdSplashScreen()
    SplashScreenManager.registerOnActivity(this)
    super.onCreate(null)
  }

  /**
   * Expo holds the launch screen only for the first activity of a process. The accessibility
   * service keeps our process alive, so opening the app again showed it half loaded. This turns
   * the hold back on; JS ends it each time the app opens (app/_layout.tsx).
   */
  private fun holdSplashScreen() {
    try {
      SplashScreenManager::class.java.getDeclaredField("keepSplashScreenOnScreen").apply {
        isAccessible = true
        setBoolean(null, true)
      }
    } catch (e: ReflectiveOperationException) {
      Log.w("MainActivity", "expo-splash-screen changed: can't hold the launch screen on a reopen", e)
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }

  /**
    * Align the back button behavior with Android S
    * where moving root activities to background instead of finishing activities.
    * @see <a href="https://developer.android.com/reference/android/app/Activity#onBackPressed()">onBackPressed</a>
    */
  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              // For non-root activities, use the default implementation to finish them.
              super.invokeDefaultOnBackPressed()
          }
          return
      }

      // Use the default back button implementation on Android S
      // because it's doing more than [Activity.moveTaskToBack] in fact.
      super.invokeDefaultOnBackPressed()
  }
}
