package expo.modules.examlock

import android.app.ActivityManager
import android.content.Context
import android.view.WindowManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Keeps a student inside the app while an exam is running.
 *
 * Android's screen pinning: the home and recent-apps buttons stop working and notifications cannot be
 * opened. The phone asks the student to agree the first time, and a button combination can undo it,
 * so the app also checks `isPinned` and treats an undone pin as leaving the exam.
 * While locked the screen stays on and cannot be captured or recorded.
 */
class ExamLockModule : Module() {
  private val flags = WindowManager.LayoutParams.FLAG_SECURE or WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON

  override fun definition() = ModuleDefinition {
    Name("ExamLock")

    Function("isPinned") {
      val manager = appContext.reactContext?.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
      manager != null && manager.lockTaskModeState != ActivityManager.LOCK_TASK_MODE_NONE
    }

    // Asks the phone to pin the app. Safe to call again when the student refused or undid it.
    AsyncFunction("lock") {
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      activity.window.addFlags(flags)
      try {
        activity.startLockTask()
        true
      } catch (e: Exception) {
        false
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("unlock") {
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      activity.window.clearFlags(flags)
      try {
        activity.stopLockTask()
      } catch (e: Exception) {
        // It was not pinned.
      }
      true
    }.runOnQueue(Queues.MAIN)
  }
}
