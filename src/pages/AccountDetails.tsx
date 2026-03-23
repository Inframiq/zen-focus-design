import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";
import {
  ArrowLeft, Camera, User, Mail, Calendar, Users,
  Lock, Eye, EyeOff, CreditCard, ChevronRight,
  Check, Shield, FileText,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────────────

interface PersonalInfo {
  displayName: string;
  email: string;
  gender: string;
  age: string;
  occupation: string;
  work_start_time: string;
  work_end_time: string;
  daily_focus_goal: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const SectionHeader = ({ icon: Icon, title }: { icon: any; title: string }) => (
  <div className="flex items-center gap-2 mb-4">
    <Icon className="w-4 h-4 text-primary" />
    <h3 className="font-display text-base text-foreground">{title}</h3>
  </div>
);

const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-3xl bg-card/80 border border-border shadow-card p-5 ${className}`}>
    {children}
  </div>
);

const Field = ({
  label, value, onChange, type = "text", disabled = false, placeholder = "",
}: {
  label: string; value: string; onChange?: (v: string) => void;
  type?: string; disabled?: boolean; placeholder?: string;
}) => (
  <div>
    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">
      {label}
    </p>
    {disabled ? (
      <p className="text-sm font-body text-foreground py-2">{value || "—"}</p>
    ) : (
      <input
        type={type}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className="w-full text-sm font-body text-foreground bg-muted/50 border border-border
          rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20
          placeholder:text-muted-foreground transition-colors"
      />
    )}
  </div>
);

const SelectField = ({
  label, value, options, onChange,
}: {
  label: string; value: string; options: { id: string; label: string }[]; onChange: (v: string) => void;
}) => (
  <div>
    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">
      {label}
    </p>
    <div className="flex gap-2 flex-wrap">
      {options.map((opt) => (
        <button
          key={opt.id}
          onClick={() => onChange(opt.id)}
          className={`px-3 py-1.5 rounded-full text-xs font-body font-medium transition-all ${
            value === opt.id
              ? "bg-primary text-primary-foreground"
              : "bg-muted/60 text-muted-foreground border border-border"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  </div>
);

// ── Billing history mock ───────────────────────────────────────────────────────

const billingHistory = [
  { id: "1", date: "Mar 12, 2026", desc: "Pro Monthly",  amount: "$8.00",  status: "Paid" },
  { id: "2", date: "Feb 12, 2026", desc: "Pro Monthly",  amount: "$8.00",  status: "Paid" },
  { id: "3", date: "Jan 12, 2026", desc: "Pro Monthly",  amount: "$8.00",  status: "Paid" },
];

// ── Main page ─────────────────────────────────────────────────────────────────

const AccountDetails = () => {
  const navigate = useNavigate();
  const { session, user } = useAuth();

  const sessionDefaults = (): PersonalInfo => ({
    displayName:
      (user?.user_metadata?.display_name as string) ||
      (user?.user_metadata?.full_name as string) ||
      user?.email?.split("@")[0] ||
      "",
    email: user?.email || session?.user?.email || "",
    gender: "", age: "",
    occupation: "", work_start_time: "09:00", work_end_time: "17:00", daily_focus_goal: "2",
  });

  const [info, setInfo] = useState<PersonalInfo>(sessionDefaults);
  const [loading, setLoading] = useState(true);
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [draft, setDraft] = useState(sessionDefaults);
  const [saving, setSaving] = useState(false);

  // Password state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);

  const isPro = false;

  // Load real user data from API and merge on top of session defaults
  useEffect(() => {
    const base = sessionDefaults();
    const load = async () => {
      const token = session?.access_token;
      if (!token) { setLoading(false); return; }
      try {
        const res = await fetch(`${API_URL}/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const loaded: PersonalInfo = {
            displayName: data.display_name || base.displayName,
            email: data.email || base.email,
            gender: data.gender || "",
            age: data.age ? String(data.age) : "",
            occupation: data.occupation || "",
            work_start_time: data.work_start_time || "09:00",
            work_end_time: data.work_end_time || "17:00",
            daily_focus_goal: data.daily_focus_goal ? String(data.daily_focus_goal) : "2",
          };
          setInfo(loaded);
          setDraft(loaded);
        }
      } catch (_) {}
      setLoading(false);
    };
    load();
  }, [session]);

  const fadeUp = (delay = 0) => ({
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay },
  });

  const savePersonal = async () => {
    setSaving(true);
    const token = session?.access_token;
    if (token) {
      try {
        await fetch(`${API_URL}/users/me`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            display_name: draft.displayName,
            gender: draft.gender || null,
            age: draft.age ? parseInt(draft.age) : null,
            occupation: draft.occupation || null,
            work_start_time: draft.work_start_time || null,
            work_end_time: draft.work_end_time || null,
            daily_focus_goal: draft.daily_focus_goal ? parseInt(draft.daily_focus_goal) : null,
          }),
        });
        // Sync display_name back to Supabase user_metadata so Profile page stays in sync
        if (draft.displayName) {
          await supabase.auth.updateUser({ data: { display_name: draft.displayName } });
        }
        setInfo(draft);
      } catch (_) {}
    }
    setSaving(false);
    setEditingPersonal(false);
  };

  const deleteAccount = async () => {
    const token = session?.access_token;
    if (token) {
      try {
        const res = await fetch(`${API_URL}/users/me`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok && res.status !== 204) {
          const body = await res.json().catch(() => ({}));
          alert(body.detail || "Failed to delete account. Please try again.");
          return;
        }
      } catch (_) {
        alert("Network error. Please check your connection and try again.");
        return;
      }
    }
    // Sign out locally regardless — clears the Supabase session cookie/token
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const savePassword = async () => {
    if (!passwords.next || passwords.next !== passwords.confirm) return;
    if (passwords.next.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    setPasswordError("");
    // Re-authenticate with current password first
    const { data: userData } = await supabase.auth.getUser();
    const email = userData.user?.email ?? "";
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email,
      password: passwords.current,
    });
    if (signInErr) {
      setPasswordError("Current password is incorrect.");
      return;
    }
    const { error: updateErr } = await supabase.auth.updateUser({ password: passwords.next });
    if (updateErr) {
      setPasswordError(updateErr.message);
      return;
    }
    setPasswordSaved(true);
    setPasswords({ current: "", next: "", confirm: "" });
    setShowPasswordForm(false);
    setTimeout(() => setPasswordSaved(false), 3000);
  };

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto">

      {/* ── Header ── */}
      <motion.div {...fadeUp(0)} className="flex items-center gap-3 px-5 pt-12 pb-4">
        <button
          onClick={() => navigate("/profile")}
          className="w-9 h-9 rounded-full bg-card border border-border flex items-center justify-center shadow-card"
        >
          <ArrowLeft className="w-4 h-4 text-foreground" />
        </button>
        <h1 className="font-display text-xl text-foreground">Account</h1>
      </motion.div>

      <div className="px-5 pb-16 space-y-4">

        {/* ── Avatar ── */}
        <motion.div {...fadeUp(0.06)} className="flex flex-col items-center py-4">
          <div className="relative">
            <div className="w-20 h-20 rounded-full gradient-primary flex items-center justify-center shadow-elevated">
              <User className="w-9 h-9 text-primary-foreground" />
            </div>
            <button className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-accent flex items-center justify-center shadow-soft">
              <Camera className="w-3.5 h-3.5 text-white" />
            </button>
          </div>
          <p className="font-display text-lg text-foreground mt-3">{info.displayName}</p>
          <p className="text-xs text-muted-foreground font-body">{info.email}</p>
        </motion.div>

        {/* ── Personal Information ── */}
        <motion.div {...fadeUp(0.1)}>
          <Card>
            <div className="flex items-start justify-between mb-4">
              <SectionHeader icon={User} title="Personal Information" />
              {editingPersonal ? (
                <div className="flex gap-2">
                  <button
                    onClick={() => { setDraft(info); setEditingPersonal(false); }}
                    className="text-xs font-body text-muted-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={savePersonal}
                    disabled={saving}
                    className="flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-body font-medium disabled:opacity-60"
                  >
                    <Check className="w-3 h-3" /> {saving ? "Saving..." : "Save"}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => { setDraft(info); setEditingPersonal(true); }}
                  className="text-xs font-body text-primary font-medium"
                >
                  Edit
                </button>
              )}
            </div>

            <div className="space-y-4">
              <Field
                label="Display Name"
                value={editingPersonal ? draft.displayName : info.displayName}
                onChange={(v) => setDraft((p) => ({ ...p, displayName: v }))}
                disabled={!editingPersonal}
                placeholder="Your name"
              />
              <Field
                label="Email Address"
                value={editingPersonal ? draft.email : info.email}
                onChange={(v) => setDraft((p) => ({ ...p, email: v }))}
                type="email"
                disabled={!editingPersonal}
                placeholder="you@example.com"
              />
              <Field
                label="Age"
                value={editingPersonal ? draft.age : info.age}
                onChange={(v) => setDraft((p) => ({ ...p, age: v }))}
                type="number"
                disabled={!editingPersonal}
                placeholder="—"
              />
              {editingPersonal ? (
                <SelectField
                  label="Gender"
                  value={draft.gender}
                  onChange={(v) => setDraft((p) => ({ ...p, gender: v }))}
                  options={[
                    { id: "male",   label: "Male" },
                    { id: "female", label: "Female" },
                    { id: "other",  label: "Other" },
                    { id: "prefer_not", label: "Prefer not to say" },
                  ]}
                />
              ) : (
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">Gender</p>
                  <p className="text-sm font-body text-foreground py-2 capitalize">
                    {info.gender === "prefer_not" ? "Prefer not to say" : info.gender || "—"}
                  </p>
                </div>
              )}

              {/* Occupation */}
              <Field
                label="Occupation"
                value={editingPersonal ? draft.occupation : info.occupation}
                onChange={(v) => setDraft((p) => ({ ...p, occupation: v }))}
                disabled={!editingPersonal}
                placeholder="e.g. Software Engineer, Student..."
              />

              {/* Work hours */}
              {editingPersonal ? (
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">Work Hours</p>
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <p className="text-[10px] text-muted-foreground font-body mb-1">Start</p>
                      <input
                        type="time"
                        value={draft.work_start_time}
                        onChange={(e) => setDraft((p) => ({ ...p, work_start_time: e.target.value }))}
                        className="w-full text-sm font-body text-foreground bg-muted/50 border border-border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-[10px] text-muted-foreground font-body mb-1">End</p>
                      <input
                        type="time"
                        value={draft.work_end_time}
                        onChange={(e) => setDraft((p) => ({ ...p, work_end_time: e.target.value }))}
                        className="w-full text-sm font-body text-foreground bg-muted/50 border border-border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">Work Hours</p>
                  <p className="text-sm font-body text-foreground py-2">
                    {info.work_start_time && info.work_end_time
                      ? `${info.work_start_time} – ${info.work_end_time}`
                      : "—"}
                  </p>
                </div>
              )}

              {/* Daily focus goal */}
              <Field
                label="Daily Focus Goal (hours)"
                value={editingPersonal ? draft.daily_focus_goal : info.daily_focus_goal}
                onChange={(v) => setDraft((p) => ({ ...p, daily_focus_goal: v }))}
                type="number"
                disabled={!editingPersonal}
                placeholder="e.g. 2"
              />
            </div>
          </Card>
        </motion.div>

        {/* ── Security ── */}
        <motion.div {...fadeUp(0.14)}>
          <Card>
            <SectionHeader icon={Shield} title="Security" />

            {/* Change password row */}
            <button
              onClick={() => setShowPasswordForm((v) => !v)}
              className="w-full flex items-center justify-between py-2"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-muted/60 flex items-center justify-center">
                  <Lock className="w-4 h-4 text-muted-foreground" />
                </div>
                <div className="text-left">
                  <p className="text-sm font-body text-foreground font-medium">Change Password</p>
                  <p className="text-xs text-muted-foreground font-body">Update your account password</p>
                </div>
              </div>
              <motion.div animate={{ rotate: showPasswordForm ? 90 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </motion.div>
            </button>

            <AnimatePresence>
              {showPasswordForm && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="pt-4 space-y-3 border-t border-border mt-3">
                    {/* Current password */}
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">
                        Current Password
                      </p>
                      <div className="relative">
                        <input
                          type={showCurrent ? "text" : "password"}
                          value={passwords.current}
                          onChange={(e) => setPasswords((p) => ({ ...p, current: e.target.value }))}
                          placeholder="••••••••"
                          className="w-full text-sm font-body bg-muted/50 border border-border rounded-xl px-3 py-2.5 pr-10 focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        <button onClick={() => setShowCurrent((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                          {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* New password */}
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">
                        New Password
                      </p>
                      <div className="relative">
                        <input
                          type={showNext ? "text" : "password"}
                          value={passwords.next}
                          onChange={(e) => setPasswords((p) => ({ ...p, next: e.target.value }))}
                          placeholder="••••••••"
                          className="w-full text-sm font-body bg-muted/50 border border-border rounded-xl px-3 py-2.5 pr-10 focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        <button onClick={() => setShowNext((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                          {showNext ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm password */}
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-body mb-1.5">
                        Confirm New Password
                      </p>
                      <input
                        type="password"
                        value={passwords.confirm}
                        onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))}
                        placeholder="••••••••"
                        className={`w-full text-sm font-body bg-muted/50 border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 ${
                          passwords.confirm && passwords.next !== passwords.confirm
                            ? "border-red-400"
                            : "border-border"
                        }`}
                      />
                      {passwords.confirm && passwords.next !== passwords.confirm && (
                        <p className="text-[10px] text-red-500 font-body mt-1">Passwords do not match</p>
                      )}
                    </div>

                    {passwordError && (
                      <p className="text-[11px] text-red-500 font-body">{passwordError}</p>
                    )}
                    <button
                      onClick={savePassword}
                      disabled={!passwords.current || !passwords.next || passwords.next !== passwords.confirm}
                      className="w-full py-2.5 rounded-xl text-sm font-semibold font-body gradient-primary text-primary-foreground disabled:opacity-40 transition-opacity mt-1"
                    >
                      Update Password
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Success toast */}
            <AnimatePresence>
              {passwordSaved && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="flex items-center gap-2 mt-3 p-3 rounded-xl bg-green-50 border border-green-200"
                >
                  <Check className="w-4 h-4 text-green-600 flex-shrink-0" />
                  <p className="text-xs text-green-700 font-body">Password updated successfully.</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* 2FA row */}
            <div className="flex items-center justify-between py-2 mt-2">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-muted/60 flex items-center justify-center">
                  <Shield className="w-4 h-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-body text-foreground font-medium">Two-Factor Auth</p>
                  <p className="text-xs text-muted-foreground font-body">Coming soon</p>
                </div>
              </div>
              <span className="text-[10px] font-body text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                Soon
              </span>
            </div>
          </Card>
        </motion.div>

        {/* ── Billing ── */}
        <motion.div {...fadeUp(0.18)}>
          <Card>
            <SectionHeader icon={CreditCard} title="Billing" />

            {/* Current plan */}
            <div className="flex items-center justify-between p-3 rounded-2xl bg-muted/50 mb-4">
              <div>
                <p className="text-xs text-muted-foreground font-body">Current Plan</p>
                <p className="text-sm font-semibold font-body text-foreground mt-0.5">
                  {isPro ? "Pro Monthly" : "Free"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide font-body ${
                  isPro ? "bg-accent/20 text-accent-foreground" : "bg-muted text-muted-foreground"
                }`}>
                  {isPro ? "PRO" : "FREE"}
                </span>
                {!isPro && (
                  <button
                    onClick={() => navigate("/profile")}
                    className="text-xs font-body text-primary font-semibold"
                  >
                    Upgrade
                  </button>
                )}
              </div>
            </div>

            {/* Payment method */}
            <div className="flex items-center justify-between py-2.5 border-t border-border">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-muted/60 flex items-center justify-center">
                  <CreditCard className="w-4 h-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-sm font-body text-foreground font-medium">Payment Method</p>
                  <p className="text-xs text-muted-foreground font-body">
                    {isPro ? "•••• •••• •••• 4242" : "No payment on file"}
                  </p>
                </div>
              </div>
              {isPro && <ChevronRight className="w-4 h-4 text-muted-foreground" />}
            </div>

            {/* Billing history */}
            {isPro && (
              <div className="mt-3 border-t border-border pt-3">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                  <p className="text-xs font-body text-muted-foreground uppercase tracking-widest">
                    Billing History
                  </p>
                </div>
                <div className="space-y-2">
                  {billingHistory.map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-1.5">
                      <div>
                        <p className="text-sm font-body text-foreground">{item.desc}</p>
                        <p className="text-xs text-muted-foreground font-body">{item.date}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold font-body text-foreground">{item.amount}</p>
                        <p className="text-[10px] text-green-600 font-body">{item.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Not pro — show what billing will look like */}
            {!isPro && (
              <div className="mt-3 pt-3 border-t border-border text-center">
                <p className="text-xs text-muted-foreground font-body">
                  Upgrade to Pro to see billing history and manage payments.
                </p>
              </div>
            )}
          </Card>
        </motion.div>

        {/* ── Danger zone ── */}
        <motion.div {...fadeUp(0.22)}>
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="w-full text-center text-sm text-muted-foreground font-body py-2 active:text-red-500 transition-colors"
          >
            Delete Account
          </button>
        </motion.div>

      </div>

      {/* ── Delete confirmation modal ── */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm px-4 pb-8"
            onClick={() => setShowDeleteConfirm(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", damping: 24, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-card border border-border shadow-elevated p-6 space-y-4"
            >
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center mx-auto">
                  <Shield className="w-6 h-6 text-red-500" />
                </div>
                <h2 className="font-display text-lg text-foreground">Delete Account</h2>
                <p className="text-sm text-muted-foreground font-body">
                  Are you sure you want to delete your account? This cannot be undone and all your data will be permanently removed.
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl border border-border text-sm font-body font-medium text-foreground bg-muted/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => { setShowDeleteConfirm(false); deleteAccount(); }}
                  className="flex-1 py-2.5 rounded-xl text-sm font-body font-semibold text-white bg-red-500 transition-opacity active:opacity-80"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AccountDetails;
