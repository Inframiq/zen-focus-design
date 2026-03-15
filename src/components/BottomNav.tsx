import { useLocation, useNavigate } from "react-router-dom";
import { Home, Target, Sparkles, BarChart3, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const tabs = [
  { path: "/", label: "Home", icon: Home },
  { path: "/focus", label: "Focus", icon: Target },
  { path: "/coach", label: "AI Monk", icon: Sparkles },
  { path: "/progress", label: "Progress", icon: BarChart3 },
  { path: "/profile", label: "Profile", icon: User },
];

const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-50"
      style={{
        background: "hsl(var(--card) / 0.96)",
        backdropFilter: "blur(24px)",
        borderTop: "1px solid hsl(var(--border) / 0.5)",
      }}
    >
      <div
        className="flex items-end justify-around px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        style={{ paddingTop: 18 }}
      >
        {tabs.map((tab) => {
          const active = location.pathname === tab.path;
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              onClick={() => navigate(tab.path)}
              className="flex flex-col items-center justify-end"
              style={{ minWidth: 60 }}
            >
              {/* Box + label lift together */}
              <motion.div
                animate={active ? { y: -10 } : { y: 0 }}
                transition={{ type: "spring", stiffness: 460, damping: 30 }}
                style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}
              >
                {/* ── The box: top + left + right borders, icon + label inside ── */}
                <div
                  style={{
                    padding: "10px 16px 10px 16px",
                    borderTop:    active ? "1.5px solid hsl(var(--primary) / 0.6)"  : "1.5px solid transparent",
                    borderLeft:   active ? "1.5px solid hsl(var(--primary) / 0.45)" : "1.5px solid transparent",
                    borderRight:  active ? "1.5px solid hsl(var(--primary) / 0.45)" : "1.5px solid transparent",
                    borderBottom: "none",
                    borderRadius: "12px 12px 0 0",
                    background: active
                      ? "linear-gradient(170deg, hsl(var(--primary) / 0.15) 0%, hsl(var(--primary) / 0.07) 100%)"
                      : "transparent",
                    boxShadow: active ? "inset 0 1px 0 hsl(var(--primary) / 0.22)" : "none",
                    transition: "background 0.2s, box-shadow 0.2s",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Icon
                    style={{
                      width: 20,
                      height: 20,
                      color: active ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                      transition: "color 0.2s",
                    }}
                  />
                  <span
                    className="text-[10px] font-body"
                    style={{
                      color: active ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                      fontWeight: active ? 600 : 400,
                      letterSpacing: "0.01em",
                      transition: "color 0.2s, text-shadow 0.2s",
                      textShadow: active
                        ? "0 2px 6px hsl(var(--primary) / 0.4), 0 1px 2px hsl(var(--primary) / 0.25)"
                        : "none",
                      lineHeight: 1,
                    }}
                  >
                    {tab.label}
                  </span>
                </div>

                {/* ── Fading bottom: left strip + right strip + inner fill ── */}
                <AnimatePresence>
                  {active && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      style={{
                        position: "absolute",
                        top: "100%",
                        left: 0,
                        right: 0,
                        height: 22,
                        pointerEvents: "none",
                      }}
                    >
                      {/* Left side face — fading border */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: 1.5,
                          height: "100%",
                          background:
                            "linear-gradient(to bottom, hsl(var(--primary) / 0.45) 0%, transparent 100%)",
                        }}
                      />
                      {/* Right side face — fading border */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          right: 0,
                          width: 1.5,
                          height: "100%",
                          background:
                            "linear-gradient(to bottom, hsl(var(--primary) / 0.45) 0%, transparent 100%)",
                        }}
                      />
                      {/* Front face fill — depth illusion */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 1.5,
                          right: 1.5,
                          height: "100%",
                          background:
                            "linear-gradient(to bottom, hsl(var(--primary) / 0.12) 0%, transparent 100%)",
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
