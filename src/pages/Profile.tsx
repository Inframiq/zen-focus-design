import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { User, Shield, Bell, Lock, ChevronRight, Sparkles, Check, MessageCircle, TrendingUp, Zap, X, LogOut } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/lib/auth-context";
import { useDiscipline, DISCIPLINE_CONFIG, DisciplineMode } from "@/lib/discipline-context";
import { useToast } from "@/hooks/use-toast";

const disciplineModes = (Object.keys(DISCIPLINE_CONFIG) as DisciplineMode[]).map((id) => ({
  id,
  label: DISCIPLINE_CONFIG[id].label,
  desc: DISCIPLINE_CONFIG[id].desc,
}));

const proFeatures = [
  { icon: MessageCircle, label: "Unlimited AI Coaching" },
  { icon: TrendingUp,    label: "Full Attention Ladder — All 5 Levels" },
  { icon: Zap,           label: "Behavior Insights & Advanced Analytics" },
  { icon: Sparkles,      label: "Deep Focus Monk Mode" },
];

const lockedFeatures = [
  "Unlimited AI Coaching",
  "Full Attention Ladder — Level 4 & 5",
  "Behavior Insights & Advanced Analytics",
  "Deep Focus Monk Mode",
];

// Toggle this to preview both states
const MOCK_IS_PRO = false;
const MOCK_AI_USED = 2;
const MOCK_AI_LIMIT = 3;
const MOCK_PLAN = "Pro Monthly";
const MOCK_RENEWAL = "Apr 12, 2026";

const Profile = () => {
  const navigate = useNavigate();
  const { user, session, signOut } = useAuth();
  const { mode, changesUsedToday, canChange, changeMode } = useDiscipline();
  const { toast } = useToast();
  const MAX_DAILY = 2;
  const [isPro, setIsPro] = useState(MOCK_IS_PRO);
  const [aiUsed] = useState(MOCK_AI_USED);
  const [showUpgradeSheet, setShowUpgradeSheet] = useState(false);
  const [notifications, setNotifications] = useState({
    morning: true, evening: true, focus: false,
  });
  const [dbDisplayName, setDbDisplayName] = useState<string | null>(null);

  const fadeUp = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 } };
  const aiRemaining = MOCK_AI_LIMIT - aiUsed;
  const depleted = aiRemaining <= 0;

  // Load display_name from backend DB so edits in AccountDetails are reflected here
  useEffect(() => {
    const token = session?.access_token;
    if (!token) return;
    fetch(`${API_URL}/users/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data?.display_name) setDbDisplayName(data.display_name); })
      .catch(() => {});
  }, [session]);

  const displayName =
    dbDisplayName ||
    (user?.user_metadata?.display_name as string) ||
    user?.email?.split("@")[0] ||
    "User";
  const email = user?.email ?? "";

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto pb-28">
      <div className="px-6 pt-8 pb-2">
        <h1 className="font-display text-2xl text-foreground">Profile</h1>
      </div>

      <div className="px-5 space-y-4 mt-4">

        {/* ── User card ── */}
        <motion.div {...fadeUp} transition={{ delay: 0.05 }}>
          <Card
            className="border-border bg-card/80 shadow-card active:scale-[0.99] transition-transform"
            onClick={() => navigate("/account")}
          >
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full gradient-primary flex items-center justify-center">
                <User className="w-6 h-6 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <p className="font-display text-lg text-foreground">{displayName}</p>
                <p className="text-xs text-muted-foreground font-body">{email}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Subscription card ── */}
        <motion.div {...fadeUp} transition={{ delay: 0.08 }}>
          {isPro ? (
            /* Pro card */
            <div
              className="rounded-3xl p-5 relative overflow-hidden"
              style={{
                background: "linear-gradient(135deg, hsl(235 55% 16%) 0%, hsl(248 50% 24%) 55%, hsl(262 45% 30%) 100%)",
              }}
            >
              {/* Ambient glow */}
              <div className="absolute -top-8 -right-8 w-40 h-40 pointer-events-none opacity-20"
                style={{ background: "radial-gradient(circle, hsl(42 80% 55%), transparent 65%)" }} />

              <div className="relative z-10">
                {/* Header */}
                <div className="flex items-center gap-2.5 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider text-white font-body"
                    style={{ background: "hsl(42 65% 52%)" }}>
                    PRO
                  </span>
                  <span className="text-sm font-semibold text-white font-body">{MOCK_PLAN}</span>
                  <div className="ml-auto flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                    <span className="text-xs text-white/50 font-body">Active</span>
                  </div>
                </div>
                <p className="text-xs text-white/35 font-body mb-5">Train Your Attention</p>

                {/* Features */}
                <div className="space-y-2.5 mb-5">
                  {proFeatures.map(({ icon: Icon, label }) => (
                    <div key={label} className="flex items-center gap-2.5">
                      <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "hsl(42 65% 52%)" }} />
                      <span className="text-sm text-white/70 font-body">{label}</span>
                    </div>
                  ))}
                </div>

                {/* Footer */}
                <div className="flex items-center gap-2 pt-4 border-t border-white/10">
                  <span className="text-xs text-white/35 font-body">Renews {MOCK_RENEWAL}</span>
                  <button
                    onClick={() => setIsPro(false)}
                    className="ml-auto text-xs text-white/35 font-body underline underline-offset-2"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Free card */
            <Card className="border-border bg-card/80 shadow-card">
              <CardContent className="p-5">
                {/* Plan badge row */}
                <div className="flex items-center justify-between mb-4">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider text-muted-foreground bg-muted font-body">
                    FREE
                  </span>
                  <span className="text-xs text-muted-foreground font-body">Build Awareness</span>
                </div>

                {/* AI message usage */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs font-body text-foreground">AI Messages Today</span>
                    </div>
                    <span className={`text-xs font-semibold font-body ${depleted ? "text-red-500" : "text-foreground"}`}>
                      {aiUsed} / {MOCK_AI_LIMIT}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(aiUsed / MOCK_AI_LIMIT) * 100}%` }}
                      transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
                      className="h-full rounded-full"
                      style={{ background: depleted ? "#ef4444" : "hsl(var(--primary))" }}
                    />
                  </div>
                  {depleted && (
                    <p className="text-[10px] text-red-500 font-body mt-1">
                      Daily limit reached. Resets at midnight.
                    </p>
                  )}
                </div>

                {/* Locked features */}
                <div className="space-y-2 mb-5">
                  {lockedFeatures.map((feat) => (
                    <div key={feat} className="flex items-center gap-2">
                      <Lock className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                      <span className="text-xs text-muted-foreground font-body">{feat}</span>
                    </div>
                  ))}
                </div>

                {/* Upgrade CTA */}
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowUpgradeSheet(true)}
                  className="w-full py-3 rounded-2xl text-sm font-semibold text-white font-body"
                  style={{
                    background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%), hsl(262 42% 44%))",
                  }}
                >
                  Upgrade to Pro
                </motion.button>
              </CardContent>
            </Card>
          )}
        </motion.div>

        {/* ── Discipline Mode ── */}
        <motion.div {...fadeUp} transition={{ delay: 0.12 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-primary" />
                  <h3 className="font-display text-base text-foreground">Discipline Mode</h3>
                </div>
                <span className="text-[11px] font-body font-medium"
                  style={{ color: canChange ? "hsl(var(--muted-foreground))" : "hsl(15 65% 40%)" }}>
                  {canChange
                    ? `${MAX_DAILY - changesUsedToday} change${MAX_DAILY - changesUsedToday !== 1 ? "s" : ""} left today`
                    : "Locked until tomorrow"}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground font-body mb-4">
                Affects Screen Guard nudge frequency. Max {MAX_DAILY} changes per day.
              </p>
              <div className="space-y-2">
                {disciplineModes.map((m) => {
                  const isActive = mode === m.id;
                  const cfg = DISCIPLINE_CONFIG[m.id as DisciplineMode];
                  return (
                    <button
                      key={m.id}
                      disabled={!canChange && !isActive}
                      onClick={() => {
                        if (isActive) return;
                        const ok = changeMode(m.id as DisciplineMode);
                        if (!ok) {
                          toast({
                            title: "Limit reached",
                            description: "You can only change discipline mode twice per day.",
                            variant: "destructive",
                          });
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-xl transition-all font-body text-sm ${
                        isActive
                          ? "border"
                          : !canChange
                          ? "bg-muted/30 border border-transparent opacity-50"
                          : "bg-muted/50 border border-transparent active:opacity-75"
                      }`}
                      style={isActive ? {
                        background: `${cfg.color}14`,
                        borderColor: `${cfg.color}45`,
                      } : undefined}
                    >
                      <div className="flex items-center justify-between">
                        <p className="font-medium" style={{ color: isActive ? cfg.color : undefined }}>
                          {m.label}
                        </p>
                        {isActive && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide font-body"
                            style={{ color: cfg.color }}>
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{m.desc}</p>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Notifications ── */}
        <motion.div {...fadeUp} transition={{ delay: 0.16 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <Bell className="w-4 h-4 text-primary" />
                <h3 className="font-display text-base text-foreground">Notifications</h3>
              </div>
              <div className="space-y-4">
                {[
                  { key: "morning", label: "Morning focus reminder" },
                  { key: "evening", label: "Evening reflection reminder" },
                  { key: "focus",   label: "Focus session alerts" },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between">
                    <span className="text-sm font-body text-foreground">{item.label}</span>
                    <Switch
                      checked={notifications[item.key as keyof typeof notifications]}
                      onCheckedChange={(v) => setNotifications((p) => ({ ...p, [item.key]: v }))}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Privacy ── */}
        <motion.div {...fadeUp} transition={{ delay: 0.2 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <Lock className="w-4 h-4 text-primary" />
                <h3 className="font-display text-base text-foreground">Privacy</h3>
              </div>
              <p className="text-sm text-muted-foreground font-body leading-relaxed">
                Your focus data stays private and secure. AI Monk processes insights on-device and never shares your personal data.
              </p>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Sign out ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="px-5 mt-5"
        >
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2.5 py-4 rounded-2xl font-body text-sm font-semibold text-red-500 border border-red-200 bg-red-50/60 active:bg-red-100 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </motion.div>

      </div>

      {/* ── Upgrade sheet ── */}
      <AnimatePresence>
        {showUpgradeSheet && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-40"
              onClick={() => setShowUpgradeSheet(false)}
            />
            {/* Sheet */}
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-50 rounded-t-3xl px-6 pb-10 pt-4"
              style={{ background: "hsl(40 20% 97%)" }}
            >
              {/* Handle */}
              <div className="w-10 h-1 rounded-full bg-border mx-auto mb-6" />

              <button onClick={() => setShowUpgradeSheet(false)}
                className="absolute top-4 right-5 p-1 rounded-full text-muted-foreground">
                <X className="w-4 h-4" />
              </button>

              <h2 className="font-display text-2xl text-foreground mb-1">Upgrade to Pro</h2>
              <p className="text-sm text-muted-foreground font-body mb-7">
                Train your attention. Build real discipline.
              </p>

              {/* Monthly plan */}
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={() => { setIsPro(true); setShowUpgradeSheet(false); }}
                className="w-full rounded-2xl p-5 mb-3 flex items-center justify-between text-white"
                style={{ background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%), hsl(262 42% 44%))" }}
              >
                <div className="text-left">
                  <p className="font-semibold text-sm font-body">Pro Monthly</p>
                </div>
                <div className="text-right">
                  <span className="font-display text-2xl">$8</span>
                  <span className="text-xs text-white/60 font-body"> / month</span>
                </div>
              </motion.button>

              {/* Annual plan */}
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={() => { setIsPro(true); setShowUpgradeSheet(false); }}
                className="w-full rounded-2xl p-5 mb-6 flex items-center justify-between text-white"
                style={{ background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%), hsl(262 42% 44%))" }}
              >
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm font-body">Pro Annual</p>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{ background: "hsl(42 65% 52%)" }}>
                      Save 37%
                    </span>
                  </div>
                  <p className="text-xs text-white/50 font-body mt-0.5">$5 / month effective</p>
                </div>
                <div className="text-right">
                  <span className="font-display text-2xl">$60</span>
                  <span className="text-xs text-white/60 font-body"> / year</span>
                </div>
              </motion.button>

              <p className="text-center text-xs text-muted-foreground font-body">
                Cancel anytime. No hidden fees.
              </p>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Profile;
