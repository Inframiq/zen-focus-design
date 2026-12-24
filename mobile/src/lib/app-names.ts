const APP_NAMES: Record<string, string> = {
  instagram: "Instagram",
  youtube: "YouTube",
  twitter: "Twitter / X",
  tiktok: "TikTok",
  reddit: "Reddit",
  facebook: "Facebook",
  snapchat: "Snapchat",
  linkedin: "LinkedIn",
};

/** The name to show for a lockable app's id. */
export const appName = (id: string) => APP_NAMES[id] ?? id;
