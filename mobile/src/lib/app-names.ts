/** The apps that can be guarded or locked. Android's package names are in SocialApps.java. */
const APPS: Record<string, { name: string; emoji?: string }> = {
  instagram: { name: "Instagram", emoji: "📷" },
  youtube: { name: "YouTube", emoji: "▶️" },
  facebook: { name: "Facebook", emoji: "📘" },
  snapchat: { name: "Snapchat", emoji: "👻" },
  tiktok: { name: "TikTok", emoji: "🎵" },
  twitter: { name: "X (Twitter)", emoji: "𝕏" },
  reddit: { name: "Reddit", emoji: "👾" },
  threads: { name: "Threads" },
  linkedin: { name: "LinkedIn", emoji: "💼" },
  pinterest: { name: "Pinterest" },
  discord: { name: "Discord" },
  whatsapp: { name: "WhatsApp" },
  telegram: { name: "Telegram" },
  messenger: { name: "Messenger" },
  sharechat: { name: "ShareChat" },
  moj: { name: "Moj" },
  josh: { name: "Josh" },
  twitch: { name: "Twitch" },
  tumblr: { name: "Tumblr" },
  quora: { name: "Quora" },
  bereal: { name: "BeReal" },
  bluesky: { name: "Bluesky" },
  mastodon: { name: "Mastodon" },
  wechat: { name: "WeChat" },
  vk: { name: "VK" },
};

export const APP_IDS = Object.keys(APPS);

/** Offered where the phone can't be asked what's installed (iOS, and the dev-only web target). */
export const COMMON_APP_IDS = APP_IDS.filter((id) => APPS[id].emoji);

/** The name to show for a lockable app's id. */
export const appName = (id: string) => APPS[id]?.name ?? id;

/** Stands in for an app's own icon where there is none. */
export const appEmoji = (id: string) => APPS[id]?.emoji ?? "📱";

/** The apps to start with: the user's own choice, or else the usual ones. Never one that isn't offered. */
export const pickedApps = (offered: string[], picked: string[] | null, usual: string[]) =>
  offered.filter((id) => (picked ?? usual).includes(id));
