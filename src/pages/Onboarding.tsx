import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ArrowLeft, Briefcase, Clock, Target, Users, Calendar } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const GENDER_OPTIONS = [
  { id: "male",       label: "Male" },
  { id: "female",     label: "Female" },
  { id: "other",      label: "Other" },
  { id: "prefer_not", label: "Prefer not to say" },
];

const FOCUS_GOALS = [1, 2, 3, 4, 5, 6];

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

async function saveProfile(token: string, data: object) {
  await fetch(`${API_URL}/users/me`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  });
}

// ── Step components ───────────────────────────────────────────────────────────

const StepIndicator = ({ current, total }: { current: number; total: number }) => (
  <div className="flex gap-2 justify-center mb-8">
    {Array.from({ length: total }).map((_, i) => (
      <div
        key={i}
        className={`h-1.5 rounded-full transition-all duration-300 ${
          i < current ? "w-6 bg-primary" : i === current ? "w-8 bg-primary" : "w-4 bg-border"
        }`}
      />
    ))}
  </div>
);

const PillSelect = ({
  options, value, onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) => (
  <div className="flex flex-wrap gap-2">
    {options.map((opt) => (
      <button
        key={opt.id}
        type="button"
        onClick={() => onChange(opt.id)}
        className={`px-4 py-2 rounded-full text-sm font-body font-medium transition-all ${
          value === opt.id
            ? "bg-primary text-white shadow-soft"
            : "bg-card border border-border text-foreground active:border-primary/50"
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Onboarding() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    age: "",
    gender: "",
    occupation: "",
    work_start_time: "09:00",
    work_end_time: "17:00",
    daily_focus_goal: 2,
  });

  const set = (key: string, val: string | number) =>
    setForm((p) => ({ ...p, [key]: val }));

  const TOTAL_STEPS = 4;

  const handleFinish = async () => {
    setSaving(true);
    try {
      const token = session?.access_token;
      if (token) {
        await saveProfile(token, {
          display_name: session.user?.user_metadata?.display_name || null,
          age: form.age ? parseInt(form.age) : null,
          gender: form.gender || null,
          occupation: form.occupation || null,
          work_start_time: form.work_start_time,
          work_end_time: form.work_end_time,
          daily_focus_goal: form.daily_focus_goal,
          onboarding_complete: true,
        });
      }
    } catch (_) {/* non-blocking */}
    navigate("/");
  };

  const slide = {
    initial: { opacity: 0, x: 40 },
    animate: { opacity: 1, x: 0 },
    exit:    { opacity: 0, x: -40 },
    transition: { duration: 0.25, ease: "easeOut" },
  };

  return (
    <div
      className="min-h-screen max-w-md mx-auto flex flex-col px-6 pt-14 pb-10"
      style={{ background: "hsl(40 20% 97%)" }}
    >
      {/* Logo */}
      <div className="flex flex-col items-center mb-10">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mb-4 shadow-elevated"
          style={{ background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))" }}
        >
          <span className="text-white text-2xl">✦</span>
        </div>
        <h1 className="font-display text-2xl text-foreground">Set Up Your Profile</h1>
        <p className="text-sm text-muted-foreground font-body mt-1 text-center">
          Help the AI Monk understand you better
        </p>
      </div>

      <StepIndicator current={step} total={TOTAL_STEPS} />

      <div className="flex-1">
        <AnimatePresence mode="wait">

          {/* Step 0 — Age & Gender */}
          {step === 0 && (
            <motion.div key="s0" {...slide}>
              <div className="flex items-center gap-2 mb-1">
                <Users className="w-4 h-4 text-primary" />
                <p className="text-xs uppercase tracking-widest text-muted-foreground font-body">Step 1 of 4</p>
              </div>
              <h2 className="font-display text-2xl text-foreground mb-1">About you</h2>
              <p className="text-sm text-muted-foreground font-body mb-7">
                Used to personalise your focus recommendations.
              </p>

              <div className="space-y-6">
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-muted-foreground font-body block mb-2">
                    Age
                  </label>
                  <input
                    type="number"
                    min="13"
                    max="99"
                    value={form.age}
                    onChange={(e) => set("age", e.target.value)}
                    placeholder="Enter your age"
                    className="w-full px-4 py-3 rounded-2xl bg-card border border-border text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase tracking-widest text-muted-foreground font-body block mb-2">
                    Gender
                  </label>
                  <PillSelect
                    options={GENDER_OPTIONS}
                    value={form.gender}
                    onChange={(v) => set("gender", v)}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 1 — Occupation */}
          {step === 1 && (
            <motion.div key="s1" {...slide}>
              <div className="flex items-center gap-2 mb-1">
                <Briefcase className="w-4 h-4 text-primary" />
                <p className="text-xs uppercase tracking-widest text-muted-foreground font-body">Step 2 of 4</p>
              </div>
              <h2 className="font-display text-2xl text-foreground mb-1">What do you do?</h2>
              <p className="text-sm text-muted-foreground font-body mb-7">
                Helps the Monk tailor focus sessions to your work style.
              </p>

              <div>
                <label className="text-[10px] uppercase tracking-widest text-muted-foreground font-body block mb-2">
                  Occupation
                </label>
                <input
                  type="text"
                  value={form.occupation}
                  onChange={(e) => set("occupation", e.target.value)}
                  placeholder="e.g. Software Engineer, Designer, Student..."
                  className="w-full px-4 py-3 rounded-2xl bg-card border border-border text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </motion.div>
          )}

          {/* Step 2 — Work hours */}
          {step === 2 && (
            <motion.div key="s2" {...slide}>
              <div className="flex items-center gap-2 mb-1">
                <Clock className="w-4 h-4 text-primary" />
                <p className="text-xs uppercase tracking-widest text-muted-foreground font-body">Step 3 of 4</p>
              </div>
              <h2 className="font-display text-2xl text-foreground mb-1">Your work hours</h2>
              <p className="text-sm text-muted-foreground font-body mb-7">
                The Monk will schedule focus sessions within these hours.
              </p>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-muted-foreground font-body block mb-2">
                    Start time
                  </label>
                  <input
                    type="time"
                    value={form.work_start_time}
                    onChange={(e) => set("work_start_time", e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-card border border-border text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-widest text-muted-foreground font-body block mb-2">
                    End time
                  </label>
                  <input
                    type="time"
                    value={form.work_end_time}
                    onChange={(e) => set("work_end_time", e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-card border border-border text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 3 — Focus goal */}
          {step === 3 && (
            <motion.div key="s3" {...slide}>
              <div className="flex items-center gap-2 mb-1">
                <Target className="w-4 h-4 text-primary" />
                <p className="text-xs uppercase tracking-widest text-muted-foreground font-body">Step 4 of 4</p>
              </div>
              <h2 className="font-display text-2xl text-foreground mb-1">Daily focus goal</h2>
              <p className="text-sm text-muted-foreground font-body mb-7">
                How many hours of deep focus do you want per day?
              </p>

              <div className="grid grid-cols-3 gap-3">
                {FOCUS_GOALS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => set("daily_focus_goal", h)}
                    className={`py-5 rounded-2xl text-center transition-all ${
                      form.daily_focus_goal === h
                        ? "shadow-elevated text-white"
                        : "bg-card border border-border text-foreground"
                    }`}
                    style={form.daily_focus_goal === h ? {
                      background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))",
                    } : undefined}
                  >
                    <p className="font-display text-2xl">{h}</p>
                    <p className="text-[10px] font-body mt-0.5 opacity-70">
                      {h === 1 ? "hour" : "hours"}
                    </p>
                  </button>
                ))}
              </div>

              <p className="text-center text-xs text-muted-foreground font-body mt-4">
                You can change this any time in your profile.
              </p>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* Navigation */}
      <div className="flex gap-3 mt-8">
        {step > 0 && (
          <button
            onClick={() => setStep((s) => s - 1)}
            className="w-12 h-12 rounded-2xl bg-card border border-border flex items-center justify-center flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-foreground" />
          </button>
        )}

        <button
          onClick={step < TOTAL_STEPS - 1 ? () => setStep((s) => s + 1) : handleFinish}
          disabled={saving}
          className="flex-1 h-12 rounded-2xl text-sm font-semibold font-body text-white flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
          style={{ background: "linear-gradient(135deg, hsl(235 55% 24%), hsl(248 48% 38%))" }}
        >
          {saving ? "Saving..." : step < TOTAL_STEPS - 1 ? "Continue" : "Start My Journey"}
          {!saving && <ArrowRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Skip */}
      <button
        onClick={() => navigate("/")}
        className="text-center text-xs text-muted-foreground font-body mt-4 underline underline-offset-2"
      >
        Skip for now
      </button>
    </div>
  );
}
