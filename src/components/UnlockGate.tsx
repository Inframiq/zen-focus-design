import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Send, Loader2, Unlock } from "lucide-react";
import { FocusLock } from "@/hooks/use-focus-lock";

interface UnlockGateProps {
  lock: FocusLock;
  onClose: () => void;
  onUnlocked: () => void;
  validateUnlock: (reason: string) => Promise<{ approved: boolean; message: string }>;
  unlockEarly: (reason?: string) => Promise<boolean>;
}

type Step = "prompt" | "typing" | "evaluating" | "approved" | "declined";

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

export default function UnlockGate({
  lock,
  onClose,
  onUnlocked,
  validateUnlock,
  unlockEarly,
}: UnlockGateProps) {
  const [step, setStep] = useState<Step>("prompt");
  const [reason, setReason] = useState("");
  const [submittedReason, setSubmittedReason] = useState("");
  const [monkMessage, setMonkMessage] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const appNames = lock.locked_apps
    .map((a) => APP_NAMES[a] ?? a)
    .join(", ");

  useEffect(() => {
    if (step === "typing") setTimeout(() => inputRef.current?.focus(), 100);
  }, [step]);

  const handleSubmit = async () => {
    const trimmed = reason.trim();
    if (!trimmed) return;
    setSubmittedReason(trimmed);
    setStep("evaluating");
    const result = await validateUnlock(trimmed);
    setMonkMessage(result.message);
    setStep(result.approved ? "approved" : "declined");
  };

  const handleUnlock = async () => {
    await unlockEarly(submittedReason);
    onUnlocked();
  };

  const handleRetry = () => {
    setReason("");
    setSubmittedReason("");
    setMonkMessage("");
    setStep("typing");
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col max-w-md mx-auto"
      style={{ background: "hsl(36 32% 95%)" }}
    >
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-60"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% 0%, hsl(235 55% 30% / 0.09), transparent)",
        }}
      />

      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-14 pb-5 relative">
        <div>
          <p className="text-[10px] font-medium tracking-widest uppercase text-muted-foreground font-body">
            Unlock Gate
          </p>
          <h1 className="font-display text-2xl text-foreground">The Monk Awaits</h1>
        </div>
        <button
          onClick={onClose}
          className="active:opacity-60 p-1.5 rounded-xl"
          style={{ background: "hsl(var(--card))" }}
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </button>
      </div>

      {/* Chat area */}
      <div className="flex-1 overflow-y-auto px-5 pb-6 flex flex-col gap-3.5 relative">

        {/* Monk intro */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="rounded-2xl p-4 self-start max-w-[88%]"
          style={{
            background: "white",
            boxShadow: "0 2px 16px -4px hsl(235 25% 28% / 0.12)",
            borderLeft: "3px solid hsl(42 70% 55%)",
          }}
        >
          <p className="text-sm font-body leading-relaxed text-foreground">
            You locked {appNames} with intention. Before opening those doors again —
            what is drawing you back?
          </p>
        </motion.div>

        {/* User's submitted reason */}
        <AnimatePresence>
          {submittedReason && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl px-4 py-3 self-end max-w-[85%]"
              style={{
                background:
                  "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
                boxShadow: "0 4px 16px -4px hsl(235 52% 28% / 0.35)",
              }}
            >
              <p className="text-sm font-body leading-relaxed text-white">
                {submittedReason}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Evaluating */}
        <AnimatePresence>
          {step === "evaluating" && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="self-start"
            >
              <div
                className="flex items-center gap-2 px-4 py-3 rounded-2xl"
                style={{
                  background: "white",
                  boxShadow: "0 2px 12px -4px hsl(235 25% 28% / 0.1)",
                }}
              >
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                <span className="text-xs text-muted-foreground font-body">
                  Monk is reflecting…
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Monk response */}
        <AnimatePresence>
          {(step === "approved" || step === "declined") && monkMessage && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl p-4 self-start max-w-[88%]"
              style={{
                background: "white",
                boxShadow: "0 2px 16px -4px hsl(235 25% 28% / 0.12)",
                borderLeft: `3px solid ${
                  step === "approved"
                    ? "hsl(142 60% 42%)"
                    : "hsl(42 70% 55%)"
                }`,
              }}
            >
              <p className="text-sm font-body leading-relaxed text-foreground">
                {monkMessage}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Approved → unlock button */}
        <AnimatePresence>
          {step === "approved" && (
            <motion.button
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleUnlock}
              className="self-stretch mt-1 flex items-center justify-center gap-2 rounded-2xl py-4 text-sm font-semibold font-body text-white"
              style={{
                background:
                  "linear-gradient(135deg, hsl(142 55% 26%), hsl(160 50% 34%))",
                boxShadow: "0 4px 20px -4px hsl(142 55% 26% / 0.4)",
              }}
            >
              <Unlock className="w-4 h-4" />
              Unlock Now
            </motion.button>
          )}
        </AnimatePresence>

        {/* Declined → try again */}
        <AnimatePresence>
          {step === "declined" && (
            <motion.button
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleRetry}
              className="self-stretch mt-1 rounded-2xl py-3 text-sm font-semibold font-body"
              style={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                color: "hsl(var(--muted-foreground))",
              }}
            >
              Share a different reason
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Input area */}
      <AnimatePresence>
        {(step === "prompt" || step === "typing") && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="px-5 pb-10 pt-3"
            style={{
              borderTop: "1px solid hsl(var(--border))",
              background: "hsl(36 32% 95%)",
            }}
          >
            {step === "prompt" && (
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => setStep("typing")}
                className="w-full rounded-2xl py-4 text-sm font-body font-semibold text-white"
                style={{
                  background:
                    "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
                  boxShadow: "0 4px 20px -4px hsl(235 52% 28% / 0.45)",
                }}
              >
                Tell the monk
              </motion.button>
            )}

            {step === "typing" && (
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Why do you need to unlock…"
                  rows={2}
                  className="flex-1 rounded-2xl px-4 py-3 text-sm font-body resize-none focus:outline-none"
                  style={{
                    background: "white",
                    border: "1px solid hsl(var(--border))",
                    color: "hsl(var(--foreground))",
                    boxShadow: "0 2px 8px -2px hsl(235 25% 28% / 0.08)",
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit();
                    }
                  }}
                />
                <motion.button
                  whileTap={{ scale: 0.93 }}
                  onClick={handleSubmit}
                  disabled={!reason.trim()}
                  className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full disabled:opacity-40"
                  style={{
                    background:
                      "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
                  }}
                >
                  <Send className="w-4 h-4 text-white" />
                </motion.button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
