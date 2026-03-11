import { useState } from "react";
import { motion } from "framer-motion";
import { User, Shield, Bell, Lock, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

const disciplineModes = [
  { id: "gentle", label: "Gentle", desc: "Soft reminders, flexible scheduling" },
  { id: "balanced", label: "Balanced", desc: "Consistent nudges, moderate goals" },
  { id: "strict", label: "Strict", desc: "Strong accountability, daily commitments" },
];

const Profile = () => {
  const [mode, setMode] = useState("balanced");
  const [notifications, setNotifications] = useState({
    morning: true,
    evening: true,
    focus: false,
  });

  const fadeUp = {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
  };

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto pb-28">
      <div className="px-6 pt-8 pb-2">
        <h1 className="font-display text-2xl text-foreground">Profile</h1>
      </div>

      <div className="px-5 space-y-5 mt-4">
        {/* User info */}
        <motion.div {...fadeUp} transition={{ delay: 0.05 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5 flex items-center gap-4">
              <div className="w-14 h-14 rounded-full gradient-primary flex items-center justify-center">
                <User className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <p className="font-display text-lg text-foreground">Bharath</p>
                <p className="text-xs text-muted-foreground font-body">Goal: Build deep focus</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
            </CardContent>
          </Card>
        </motion.div>

        {/* Discipline Mode */}
        <motion.div {...fadeUp} transition={{ delay: 0.1 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <Shield className="w-4 h-4 text-primary" />
                <h3 className="font-display text-base text-foreground">Discipline Mode</h3>
              </div>
              <div className="space-y-2">
                {disciplineModes.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`w-full text-left p-3 rounded-xl transition-all font-body text-sm ${
                      mode === m.id
                        ? "bg-primary/10 border border-primary/30"
                        : "bg-muted/50 border border-transparent"
                    }`}
                  >
                    <p className={`font-medium ${mode === m.id ? "text-primary" : "text-foreground"}`}>
                      {m.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{m.desc}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Notifications */}
        <motion.div {...fadeUp} transition={{ delay: 0.15 }}>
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
                  { key: "focus", label: "Focus session alerts" },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between">
                    <span className="text-sm font-body text-foreground">{item.label}</span>
                    <Switch
                      checked={notifications[item.key as keyof typeof notifications]}
                      onCheckedChange={(v) =>
                        setNotifications((prev) => ({ ...prev, [item.key]: v }))
                      }
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Privacy */}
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
      </div>
    </div>
  );
};

export default Profile;
