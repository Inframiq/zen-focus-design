class AppConstants {
  // Platform channel names
  static const usageChannel = 'com.aimonk.app/usage_stats';
  static const bgFetchChannel = 'com.aimonk.app/bg_fetch';

  // WorkManager
  static const workManagerTaskId = 'com.aimonk.app.usage_report';
  static const workManagerTaskTag = 'usage_monitoring';

  // Intervention cooldown (matches backend Redis TTL)
  static const interventionCooldownMinutes = 20;

  // Social app package names (Android)
  static const socialPackages = {
    'com.instagram.android',
    'com.facebook.katana',
    'com.twitter.android',
    'com.zhiliaoapp.musically',   // TikTok
    'com.snapchat.android',
    'com.reddit.frontpage',
    'com.pinterest',
    'com.linkedin.android',
    'com.google.android.youtube',
    'com.facebook.orca',          // Messenger
  };

  // iOS: high-risk hours for scheduled notifications (9pm–midnight)
  static const highRiskHours = [21, 22, 23, 0];
}
