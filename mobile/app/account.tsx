import React, { useState, useEffect } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { useSubscription } from "@/hooks/use-subscription";
import { apiFetch } from "@/lib/api";
import { clearLocalData } from "@/lib/local-data";
import { logger } from "@/lib/logger";
import { deactivateNativeLock } from "@/lib/native-lock";

const C = {
  bg: "#F8F6F3", card: "#F5F0E8", muted: "#EAE3DA",
  mutedFg: "#6D6B80", fg: "#171534", primary: "#221B6B",
  accent: "#C59B35", border: "#E3DAD0",
};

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

const GENDER_OPTIONS = [
  { id: "male", label: "Male" },
  { id: "female", label: "Female" },
  { id: "other", label: "Other" },
  { id: "prefer_not", label: "Prefer not to say" },
];

// ── Sub-components ────────────────────────────────────────────

function FieldLabel({ label }: { label: string }) {
  return (
    <Text style={{
      fontFamily: "DMSans_500Medium", fontSize: 10,
      color: C.mutedFg, textTransform: "uppercase", letterSpacing: 2,
      marginBottom: 6,
    }}>
      {label}
    </Text>
  );
}

function FieldValue({ value }: { value: string }) {
  return (
    <Text style={{
      fontFamily: "DMSans_400Regular", fontSize: 14,
      color: value ? C.fg : C.mutedFg, paddingVertical: 10,
    }}>
      {value || "—"}
    </Text>
  );
}

function FieldInput({
  value, onChangeText, placeholder, keyboardType = "default", secureTextEntry = false,
}: {
  value: string; onChangeText: (v: string) => void; placeholder?: string;
  keyboardType?: "default" | "email-address" | "numeric"; secureTextEntry?: boolean;
}) {
  return (
    <TextInput
      style={{
        backgroundColor: C.muted + "80", borderRadius: 14,
        paddingHorizontal: 14, paddingVertical: 12,
        fontSize: 14, color: C.fg,
        borderWidth: 1, borderColor: C.border,
        fontFamily: "DMSans_400Regular",
      }}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={C.mutedFg}
      keyboardType={keyboardType}
      secureTextEntry={secureTextEntry}
    />
  );
}

function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <View style={{
      backgroundColor: C.card, borderRadius: 24, padding: 20,
      borderWidth: 1, borderColor: C.border,
      shadowColor: C.fg, shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
    }}>
      {children}
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────

export default function AccountScreen() {
  const router = useRouter();
  const { session, user, signOut } = useAuth();
  const { subscription } = useSubscription();
  const isPro = subscription?.is_pro ?? false;

  const sessionDefaults = (): PersonalInfo => ({
    displayName:
      (user?.user_metadata?.display_name as string) ||
      (user?.user_metadata?.full_name as string) ||
      user?.email?.split("@")[0] || "",
    email: user?.email || session?.user?.email || "",
    gender: "", age: "",
    occupation: "", work_start_time: "09:00", work_end_time: "17:00",
    daily_focus_goal: "2",
  });

  const [info, setInfo] = useState<PersonalInfo>(sessionDefaults);
  const [draft, setDraft] = useState<PersonalInfo>(sessionDefaults);
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Password state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [showNext, setShowNext] = useState(false);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [pwError, setPwError] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [personalError, setPersonalError] = useState("");

  // Delete state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Load data from API
  useEffect(() => {
    const token = session?.access_token;
    if (!token) return;
    const base = sessionDefaults();
    apiFetch("/users/me", token)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data) {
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
      })
      .catch((err) => logger.warn("account", "could not load profile", err));
    // Only when the account changes: a token refresh mustn't overwrite what's being typed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const savePersonal = async () => {
    const token = session?.access_token;
    if (!token) return;
    const toInt = (v: string) => (/^\d+$/.test(v.trim()) ? parseInt(v, 10) : null);
    if (!draft.displayName.trim()) return setPersonalError("Your name can't be empty.");
    if ([draft.age, draft.daily_focus_goal].some((v) => v && toInt(v) === null)) {
      return setPersonalError("Age and focus goal must be whole numbers.");
    }
    setSaving(true);
    setPersonalError("");
    try {
      const res = await apiFetch("/users/me", token, {
        method: "PUT",
        body: JSON.stringify({
          display_name: draft.displayName.trim(),
          gender: draft.gender || null,
          age: toInt(draft.age),
          occupation: draft.occupation || null,
          work_start_time: draft.work_start_time || null,
          work_end_time: draft.work_end_time || null,
          daily_focus_goal: toInt(draft.daily_focus_goal),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await supabase.auth.updateUser({ data: { display_name: draft.displayName.trim() } });
      setInfo(draft);
      setEditingPersonal(false);
    } catch (err) {
      logger.warn("account", "profile not saved", err);
      setPersonalError("Your changes couldn't be saved. Please try again.");
    }
    setSaving(false);
  };

  const savePassword = async () => {
    setPwError("");
    if (!passwords.next || passwords.next.length < 8) {
      setPwError("Password must be at least 8 characters.");
      return;
    }
    if (passwords.next !== passwords.confirm) {
      setPwError("Passwords do not match.");
      return;
    }
    setSavingPw(true);
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: info.email,
      password: passwords.current,
    });
    if (signInErr) {
      setPwError("Current password is incorrect.");
      setSavingPw(false);
      return;
    }
    const { error: updateErr } = await supabase.auth.updateUser({ password: passwords.next });
    if (updateErr) {
      setPwError(updateErr.message);
      setSavingPw(false);
      return;
    }
    setPasswordSaved(true);
    setPasswords({ current: "", next: "", confirm: "" });
    setShowPasswordForm(false);
    setSavingPw(false);
    setTimeout(() => setPasswordSaved(false), 3000);
  };

  const handleDeleteAccount = async () => {
    if (!session?.access_token) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await apiFetch("/users/me", session.access_token, { method: "DELETE", timeoutMs: 20_000 });
      if (!res.ok) {
        setDeleteError("Your account couldn't be deleted. Please try again.");
        setDeleting(false);
        return;
      }
    } catch {
      setDeleteError("Network error. Please try again.");
      setDeleting(false);
      return;
    }
    // The account is gone: leave nothing of it on this phone
    await deactivateNativeLock().catch((err) => logger.warn("account", "could not clear lock", err));
    await signOut();
    await clearLocalData();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 48 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Header ── */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 36, height: 36, borderRadius: 18,
              backgroundColor: C.card, borderWidth: 1, borderColor: C.border,
              alignItems: "center", justifyContent: "center",
            }}
          >
            <Feather name="arrow-left" size={16} color={C.fg} />
          </TouchableOpacity>
          <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 22, color: C.fg }}>Account</Text>
        </View>

        <View style={{ paddingHorizontal: 20, gap: 14 }}>

          {/* ── Avatar ── */}
          <View style={{ alignItems: "center", paddingVertical: 16 }}>
            <View style={{ position: "relative" }}>
              <LinearGradient
                colors={["hsl(235,55%,28%)", "hsl(235,40%,45%)"]}
                style={{ width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" }}
              >
                <Feather name="user" size={36} color="#F8F6F3" />
              </LinearGradient>
              <View style={{
                position: "absolute", bottom: -2, right: -2,
                width: 28, height: 28, borderRadius: 14,
                backgroundColor: C.accent,
                alignItems: "center", justifyContent: "center",
              }}>
                <Feather name="camera" size={13} color="#FFFFFF" />
              </View>
            </View>
            <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 20, color: C.fg, marginTop: 12 }}>
              {info.displayName}
            </Text>
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, marginTop: 2 }}>
              {info.email}
            </Text>
          </View>

          {/* ── Personal Information ── */}
          <SectionCard>
            {/* Header row — title + Edit (view mode) */}
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: editingPersonal ? 12 : 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Feather name="user" size={15} color={C.primary} />
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 16, color: C.fg }}>Personal Information</Text>
              </View>
              {!editingPersonal && (
                <TouchableOpacity onPress={() => { setDraft(info); setEditingPersonal(true); }}>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 13, color: C.primary }}>Edit</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Cancel / Save row — only shown in edit mode */}
            {editingPersonal && (
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 16 }}>
                <TouchableOpacity
                  onPress={() => { setDraft(info); setPersonalError(""); setEditingPersonal(false); }}
                  style={{
                    flex: 1, paddingVertical: 10, borderRadius: 14, alignItems: "center",
                    borderWidth: 1, borderColor: C.border, backgroundColor: C.muted + "60",
                  }}
                >
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 13, color: C.mutedFg }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={savePersonal}
                  disabled={saving}
                  style={{
                    flex: 1, paddingVertical: 10, borderRadius: 14, alignItems: "center",
                    flexDirection: "row", justifyContent: "center", gap: 6,
                    backgroundColor: C.primary, opacity: saving ? 0.6 : 1,
                  }}
                >
                  {saving
                    ? <ActivityIndicator color="#FFFFFF" size="small" />
                    : <>
                        <Feather name="check" size={13} color="#FFFFFF" />
                        <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 13, color: "#FFFFFF" }}>Save</Text>
                      </>}
                </TouchableOpacity>
              </View>
            )}

            {personalError ? (
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "#EF4444", marginBottom: 12 }}>{personalError}</Text>
            ) : null}

            <View style={{ gap: 16 }}>
              {/* Display Name */}
              <View>
                <FieldLabel label="Display Name" />
                {editingPersonal
                  ? <FieldInput value={draft.displayName} onChangeText={(v) => setDraft((p) => ({ ...p, displayName: v }))} placeholder="Your name" />
                  : <FieldValue value={info.displayName} />}
              </View>

              {/* Email */}
              <View>
                <FieldLabel label="Email Address" />
                <FieldValue value={info.email} />
              </View>

              {/* Age */}
              <View>
                <FieldLabel label="Age" />
                {editingPersonal
                  ? <FieldInput value={draft.age} onChangeText={(v) => setDraft((p) => ({ ...p, age: v }))} placeholder="—" keyboardType="numeric" />
                  : <FieldValue value={info.age} />}
              </View>

              {/* Gender */}
              <View>
                <FieldLabel label="Gender" />
                {editingPersonal ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {GENDER_OPTIONS.map((opt) => (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setDraft((p) => ({ ...p, gender: opt.id }))}
                        style={{
                          paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
                          backgroundColor: draft.gender === opt.id ? C.primary : C.muted,
                          borderWidth: 1,
                          borderColor: draft.gender === opt.id ? C.primary : C.border,
                        }}
                      >
                        <Text style={{
                          fontFamily: "DMSans_500Medium", fontSize: 12,
                          color: draft.gender === opt.id ? "#FFFFFF" : C.mutedFg,
                        }}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <FieldValue value={
                    info.gender === "prefer_not" ? "Prefer not to say"
                    : info.gender ? info.gender.charAt(0).toUpperCase() + info.gender.slice(1)
                    : ""
                  } />
                )}
              </View>

              {/* Occupation */}
              <View>
                <FieldLabel label="Occupation" />
                {editingPersonal
                  ? <FieldInput value={draft.occupation} onChangeText={(v) => setDraft((p) => ({ ...p, occupation: v }))} placeholder="e.g. Software Engineer, Student…" />
                  : <FieldValue value={info.occupation} />}
              </View>

              {/* Work Hours */}
              <View>
                <FieldLabel label="Work Hours" />
                {editingPersonal ? (
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 10, color: C.mutedFg, marginBottom: 4 }}>Start</Text>
                      <FieldInput
                        value={draft.work_start_time}
                        onChangeText={(v) => setDraft((p) => ({ ...p, work_start_time: v }))}
                        placeholder="09:00"
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 10, color: C.mutedFg, marginBottom: 4 }}>End</Text>
                      <FieldInput
                        value={draft.work_end_time}
                        onChangeText={(v) => setDraft((p) => ({ ...p, work_end_time: v }))}
                        placeholder="17:00"
                      />
                    </View>
                  </View>
                ) : (
                  <FieldValue value={
                    info.work_start_time && info.work_end_time
                      ? `${info.work_start_time} – ${info.work_end_time}`
                      : ""
                  } />
                )}
              </View>

              {/* Daily Focus Goal */}
              <View>
                <FieldLabel label="Daily Focus Goal (Hours)" />
                {editingPersonal
                  ? <FieldInput value={draft.daily_focus_goal} onChangeText={(v) => setDraft((p) => ({ ...p, daily_focus_goal: v }))} placeholder="e.g. 2" keyboardType="numeric" />
                  : <FieldValue value={info.daily_focus_goal} />}
              </View>
            </View>
          </SectionCard>

          {/* ── Security ── */}
          <SectionCard>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <Feather name="shield" size={15} color={C.primary} />
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 16, color: C.fg }}>Security</Text>
            </View>

            {/* Change Password row */}
            <TouchableOpacity
              onPress={() => setShowPasswordForm((v) => !v)}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 8 }}
              activeOpacity={0.7}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.muted, alignItems: "center", justifyContent: "center" }}>
                  <Feather name="lock" size={15} color={C.mutedFg} />
                </View>
                <View>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 14, color: C.fg }}>Change Password</Text>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg }}>Update your account password</Text>
                </View>
              </View>
              <Feather name={showPasswordForm ? "chevron-down" : "chevron-right"} size={16} color={C.mutedFg} />
            </TouchableOpacity>

            {showPasswordForm && (
              <View style={{ borderTopWidth: 1, borderTopColor: C.border, marginTop: 12, paddingTop: 16, gap: 12 }}>
                <View>
                  <FieldLabel label="Current Password" />
                  <FieldInput
                    value={passwords.current}
                    onChangeText={(v) => setPasswords((p) => ({ ...p, current: v }))}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                </View>
                <View>
                  <FieldLabel label="New Password" />
                  <View style={{ position: "relative" }}>
                    <FieldInput
                      value={passwords.next}
                      onChangeText={(v) => setPasswords((p) => ({ ...p, next: v }))}
                      placeholder="••••••••"
                      secureTextEntry={!showNext}
                    />
                    <TouchableOpacity
                      onPress={() => setShowNext((v) => !v)}
                      style={{ position: "absolute", right: 14, top: 0, bottom: 0, justifyContent: "center" }}
                    >
                      <Feather name={showNext ? "eye-off" : "eye"} size={16} color={C.mutedFg} />
                    </TouchableOpacity>
                  </View>
                </View>
                <View>
                  <FieldLabel label="Confirm New Password" />
                  <FieldInput
                    value={passwords.confirm}
                    onChangeText={(v) => setPasswords((p) => ({ ...p, confirm: v }))}
                    placeholder="••••••••"
                    secureTextEntry
                  />
                  {passwords.confirm && passwords.next !== passwords.confirm && (
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "#EF4444", marginTop: 4 }}>
                      Passwords do not match
                    </Text>
                  )}
                </View>
                {pwError ? (
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "#EF4444" }}>{pwError}</Text>
                ) : null}
                <TouchableOpacity
                  onPress={savePassword}
                  disabled={savingPw || !passwords.current || !passwords.next || passwords.next !== passwords.confirm}
                  style={{
                    borderRadius: 14, paddingVertical: 13, alignItems: "center",
                    backgroundColor: C.primary,
                    opacity: (savingPw || !passwords.current || !passwords.next || passwords.next !== passwords.confirm) ? 0.4 : 1,
                  }}
                  activeOpacity={0.85}
                >
                  {savingPw
                    ? <ActivityIndicator color="#F5F0E8" size="small" />
                    : <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: "#F5F0E8" }}>Update Password</Text>}
                </TouchableOpacity>
              </View>
            )}

            {passwordSaved && (
              <View style={{
                flexDirection: "row", alignItems: "center", gap: 8,
                marginTop: 12, padding: 12, borderRadius: 12,
                backgroundColor: "#F0FDF4", borderWidth: 1, borderColor: "#BBF7D0",
              }}>
                <Feather name="check" size={14} color="#16A34A" />
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "#15803D" }}>
                  Password updated successfully.
                </Text>
              </View>
            )}

            {/* 2FA row */}
            <View style={{
              flexDirection: "row", alignItems: "center", justifyContent: "space-between",
              paddingVertical: 8, marginTop: 8,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.muted, alignItems: "center", justifyContent: "center" }}>
                  <Feather name="shield" size={15} color={C.mutedFg} />
                </View>
                <View>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 14, color: C.fg }}>Two-Factor Auth</Text>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg }}>Coming soon</Text>
                </View>
              </View>
              <View style={{ backgroundColor: C.muted, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: C.mutedFg }}>Soon</Text>
              </View>
            </View>
          </SectionCard>

          {/* ── Billing ── */}
          <SectionCard>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <Feather name="credit-card" size={15} color={C.primary} />
              <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 16, color: C.fg }}>Billing</Text>
            </View>

            {/* Current plan */}
            <View style={{
              flexDirection: "row", alignItems: "center", justifyContent: "space-between",
              padding: 12, borderRadius: 16, backgroundColor: C.muted + "80", marginBottom: 4,
            }}>
              <View>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg }}>Current Plan</Text>
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: C.fg, marginTop: 2 }}>
                  {!isPro ? "Free" : subscription?.plan_type === "pro_annual" ? "Pro Annual" : "Pro Monthly"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{
                  backgroundColor: isPro ? C.accent + "30" : C.muted,
                  borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3,
                }}>
                  <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 10, color: isPro ? C.accent : C.mutedFg, letterSpacing: 1 }}>
                    {isPro ? "PRO" : "FREE"}
                  </Text>
                </View>
                {!isPro && (
                  <TouchableOpacity onPress={() => router.back()}>
                    <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 12, color: C.primary }}>Upgrade</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Payment method */}
            <View style={{
              flexDirection: "row", alignItems: "center", justifyContent: "space-between",
              paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.border, marginTop: 4,
            }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: C.muted, alignItems: "center", justifyContent: "center" }}>
                  <Feather name="credit-card" size={15} color={C.mutedFg} />
                </View>
                <View>
                  <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 14, color: C.fg }}>Payment Method</Text>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg }}>
                    No payment on file
                  </Text>
                </View>
              </View>
            </View>

            {!isPro && (
              <View style={{ paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border }}>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: C.mutedFg, textAlign: "center" }}>
                  Pro subscriptions aren't available yet.
                </Text>
              </View>
            )}
          </SectionCard>

          {/* ── Delete Account ── */}
          <TouchableOpacity
            onPress={() => setShowDeleteModal(true)}
            style={{ alignItems: "center", paddingVertical: 8 }}
            activeOpacity={0.6}
          >
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: C.mutedFg }}>
              Delete Account
            </Text>
          </TouchableOpacity>

        </View>
      </ScrollView>

      {/* ── Delete confirmation modal ── */}
      <Modal visible={showDeleteModal} transparent animationType="fade" onRequestClose={() => setShowDeleteModal(false)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: "rgba(23,21,52,0.6)", justifyContent: "flex-end" }}
          activeOpacity={1}
          onPress={() => setShowDeleteModal(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={{
              margin: 16, marginBottom: 32, backgroundColor: C.card, borderRadius: 28, padding: 24,
              borderWidth: 1, borderColor: C.border,
            }}>
              <View style={{ alignItems: "center", marginBottom: 16, gap: 10 }}>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(239,68,68,0.1)", alignItems: "center", justifyContent: "center" }}>
                  <Feather name="shield" size={22} color="#EF4444" />
                </View>
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 20, color: C.fg }}>Delete Account</Text>
                <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 13, color: C.mutedFg, textAlign: "center", lineHeight: 20 }}>
                  Are you sure? This will permanently erase your profile, focus history, habits, and all settings. This cannot be undone.
                </Text>
              </View>
              {deleteError ? (
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 12, color: "#EF4444", marginBottom: 12 }}>{deleteError}</Text>
            ) : null}
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity
                  onPress={() => setShowDeleteModal(false)}
                  disabled={deleting}
                  style={{
                    flex: 1, paddingVertical: 13, borderRadius: 16, alignItems: "center",
                    borderWidth: 1, borderColor: C.border, backgroundColor: C.muted + "60",
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: C.mutedFg }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleDeleteAccount}
                  disabled={deleting}
                  style={{ flex: 1, paddingVertical: 13, borderRadius: 16, alignItems: "center", backgroundColor: "#EF4444" }}
                  activeOpacity={0.85}
                >
                  {deleting
                    ? <ActivityIndicator color="white" size="small" />
                    : <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: "white" }}>Delete</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}
