import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Loader2 } from "lucide-react";

type AuthMode = "signin" | "signup" | "forgot";

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const { signIn, signUp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      if (mode === "forgot") {
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        setResetSent(true);
        setIsLoading(false);
        return;
      }
      if (mode === "signin") {
        await signIn(email, password);
        navigate("/");
      } else {
        if (!displayName.trim()) {
          toast({ title: "Error", description: "Please enter your name", variant: "destructive" });
          setIsLoading(false);
          return;
        }
        await signUp(email, password, displayName);
        navigate("/onboarding");
      }
    } catch (error: any) {
      toast({ title: "Error", description: error.message || "Authentication failed", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setResetSent(false);
    setMode(next);
  };

  return (
    <div
      className="min-h-screen max-w-md mx-auto flex flex-col"
      style={{ background: "hsl(36 28% 96%)" }}
    >
      {/* Ambient top glow */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-72 max-w-md"
        style={{ background: "radial-gradient(ellipse 90% 55% at 50% 0%, hsl(235 55% 30% / 0.18), transparent)" }}
      />

      {/* ── Brand hero (top 40%) ── */}
      <div className="flex flex-col items-center justify-end flex-[0_0_42%] pb-10 relative">
        {/* Icon */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="w-20 h-20 rounded-3xl flex items-center justify-center mb-5"
          style={{
            background: "linear-gradient(145deg, hsl(235 52% 24%), hsl(252 48% 40%))",
            boxShadow: "0 8px 32px -6px hsl(235 52% 28% / 0.45)",
          }}
        >
          <svg width="32" height="32" viewBox="0 0 40 40" fill="none">
            <circle cx="20" cy="13" r="7.5" fill="white" fillOpacity="0.92" />
            <path d="M7 36C7 28.268 12.82 22 20 22C27.18 22 33 28.268 33 36" stroke="white" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.5 }}
          className="font-display text-3xl"
          style={{ color: "hsl(235 40% 14%)" }}
        >
          {mode === "forgot" ? "Reset Password" : "Zen Focus"}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25, duration: 0.5 }}
          className="font-body text-sm mt-1.5"
          style={{ color: "hsl(235 15% 52%)" }}
        >
          {mode === "signin"
            ? "Welcome back"
            : mode === "signup"
            ? "Begin your journey"
            : "Enter your email to continue"}
        </motion.p>
      </div>

      {/* ── Form area (bottom 60%) ── */}
      <div className="flex-1 px-6 pb-10">
        <AnimatePresence mode="wait">
          {/* ── Reset sent success ── */}
          {mode === "forgot" && resetSent ? (
            <motion.div
              key="reset-sent"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="flex flex-col items-center text-center pt-6 gap-4"
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{ background: "hsl(145 45% 94%)", border: "1px solid hsl(145 40% 85%)" }}
              >
                <span className="text-2xl">✉️</span>
              </div>
              <p className="font-body text-sm font-semibold" style={{ color: "hsl(235 35% 18%)" }}>
                Check your inbox
              </p>
              <p className="font-body text-sm leading-relaxed" style={{ color: "hsl(235 15% 50%)" }}>
                We sent a reset link to <span className="font-semibold" style={{ color: "hsl(235 35% 18%)" }}>{email}</span>
              </p>
              <button
                onClick={() => switchMode("signin")}
                className="mt-2 font-body text-sm font-semibold active:opacity-70"
                style={{ color: "hsl(235 50% 40%)" }}
              >
                Back to sign in
              </button>
            </motion.div>
          ) : (
            <motion.form
              key={mode}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.3 }}
              onSubmit={handleSubmit}
              className="flex flex-col gap-3"
            >
              {/* Mode tabs */}
              {mode !== "forgot" && (
                <div
                  className="flex rounded-2xl p-1 mb-2"
                  style={{ background: "hsl(36 22% 91%)" }}
                >
                  {(["signin", "signup"] as AuthMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => switchMode(m)}
                      className="flex-1 py-2.5 rounded-xl text-sm font-body font-medium transition-all"
                      style={mode === m ? {
                        background: "white",
                        color: "hsl(235 40% 16%)",
                        boxShadow: "0 1px 6px -1px hsl(235 30% 28% / 0.12)",
                      } : {
                        color: "hsl(235 15% 52%)",
                      }}
                    >
                      {m === "signin" ? "Sign In" : "Sign Up"}
                    </button>
                  ))}
                </div>
              )}

              {/* Back button for forgot */}
              {mode === "forgot" && (
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className="flex items-center gap-1.5 font-body text-sm mb-1 active:opacity-60 self-start"
                  style={{ color: "hsl(235 15% 50%)" }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}

              {/* Name field */}
              {mode === "signup" && (
                <div className="flex flex-col gap-1.5">
                  <label className="font-body text-xs font-medium pl-1" style={{ color: "hsl(235 20% 45%)" }}>
                    Full name
                  </label>
                  <input
                    type="text"
                    placeholder="Your name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={isLoading}
                    className="w-full px-4 py-3.5 rounded-2xl font-body text-sm focus:outline-none disabled:opacity-50"
                    style={{
                      background: "white",
                      border: "1px solid hsl(36 22% 88%)",
                      color: "hsl(235 30% 16%)",
                      boxShadow: "0 1px 4px -1px hsl(235 25% 28% / 0.07)",
                    }}
                  />
                </div>
              )}

              {/* Email field */}
              <div className="flex flex-col gap-1.5">
                <label className="font-body text-xs font-medium pl-1" style={{ color: "hsl(235 20% 45%)" }}>
                  Email
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  required
                  className="w-full px-4 py-3.5 rounded-2xl font-body text-sm focus:outline-none disabled:opacity-50"
                  style={{
                    background: "white",
                    border: "1px solid hsl(36 22% 88%)",
                    color: "hsl(235 30% 16%)",
                    boxShadow: "0 1px 4px -1px hsl(235 25% 28% / 0.07)",
                  }}
                />
              </div>

              {/* Password field */}
              {mode !== "forgot" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between pl-1 pr-0.5">
                    <label className="font-body text-xs font-medium" style={{ color: "hsl(235 20% 45%)" }}>
                      Password
                    </label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => switchMode("forgot")}
                        className="font-body text-xs active:opacity-60"
                        style={{ color: "hsl(235 45% 42%)" }}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    required
                    className="w-full px-4 py-3.5 rounded-2xl font-body text-sm focus:outline-none disabled:opacity-50"
                    style={{
                      background: "white",
                      border: "1px solid hsl(36 22% 88%)",
                      color: "hsl(235 30% 16%)",
                      boxShadow: "0 1px 4px -1px hsl(235 25% 28% / 0.07)",
                    }}
                  />
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 rounded-2xl font-body text-sm font-semibold text-white mt-2 flex items-center justify-center gap-2 active:opacity-90 disabled:opacity-60 transition-opacity"
                style={{
                  background: "linear-gradient(145deg, hsl(235 52% 26%), hsl(252 46% 40%))",
                  boxShadow: "0 4px 20px -4px hsl(235 52% 28% / 0.5)",
                }}
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                {isLoading
                  ? "Please wait…"
                  : mode === "signin"
                  ? "Sign In"
                  : mode === "signup"
                  ? "Create Account"
                  : "Send Reset Link"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
