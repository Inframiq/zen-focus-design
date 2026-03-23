import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";

export default function AccountScreen() {
  const router = useRouter();
  const { session, user, signOut } = useAuth();

  const [name, setName] = useState(user?.user_metadata?.full_name ?? "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");

  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwError, setPwError] = useState("");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSaveProfile = async () => {
    if (!session?.access_token) return;
    setSavingProfile(true);
    setProfileMsg("");
    const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    if (!error) {
      await apiFetch("/users/me", session.access_token, {
        method: "PUT",
        body: JSON.stringify({ full_name: name.trim() }),
      }).catch(() => {});
      setProfileMsg("Profile updated.");
    } else {
      setProfileMsg("Failed to update profile.");
    }
    setSavingProfile(false);
  };

  const handleChangePassword = async () => {
    setPwError("");
    setPwMsg("");
    if (!newPw || newPw.length < 6) { setPwError("Password must be at least 6 characters."); return; }
    if (newPw !== confirmPw) { setPwError("Passwords do not match."); return; }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: newPw });
    setSavingPw(false);
    if (error) { setPwError(error.message); return; }
    setPwMsg("Password updated.");
    setCurrentPw(""); setNewPw(""); setConfirmPw("");
  };

  const handleDeleteAccount = async () => {
    if (!session?.access_token) return;
    setDeleting(true);
    try {
      const res = await apiFetch("/users/me", session.access_token, { method: "DELETE" });
      if (res.ok) {
        await supabase.auth.signOut();
      } else {
        Alert.alert("Error", "Failed to delete account. Please try again.");
        setDeleting(false);
        setShowDeleteModal(false);
      }
    } catch {
      Alert.alert("Error", "Network error. Please try again.");
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View className="px-5 pt-6 pb-4 flex-row items-center gap-3">
          <TouchableOpacity onPress={() => router.back()} className="mr-1">
            <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_400Regular" }}>← Back</Text>
          </TouchableOpacity>
          <Text className="text-white text-2xl flex-1" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
            Account
          </Text>
        </View>

        {/* Profile section */}
        <View className="mx-5 mb-5 bg-[#1E1F35] rounded-3xl p-5 border border-[#2A2B45]">
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-4" style={{ fontFamily: "DMSans_500Medium" }}>
            Profile
          </Text>
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>
            Display Name
          </Text>
          <TextInput
            className="bg-[#16172A] text-white rounded-2xl px-4 py-4 text-sm mb-4 border border-[#2A2B45]"
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor="#6B6B8A"
            style={{ fontFamily: "DMSans_400Regular" }}
          />
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-2" style={{ fontFamily: "DMSans_500Medium" }}>
            Email
          </Text>
          <View className="bg-[#16172A] rounded-2xl px-4 py-4 mb-4 border border-[#2A2B45]">
            <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_400Regular" }}>
              {user?.email ?? ""}
            </Text>
          </View>
          {profileMsg ? (
            <Text className="text-green-400 text-xs mb-3 text-center" style={{ fontFamily: "DMSans_400Regular" }}>{profileMsg}</Text>
          ) : null}
          <TouchableOpacity
            onPress={handleSaveProfile}
            disabled={savingProfile}
            className="rounded-2xl py-4 items-center"
            style={{ backgroundColor: "#3B3B8F" }}
            activeOpacity={0.8}
          >
            {savingProfile
              ? <ActivityIndicator color="white" />
              : <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>Save Profile</Text>
            }
          </TouchableOpacity>
        </View>

        {/* Change password section */}
        <View className="mx-5 mb-5 bg-[#1E1F35] rounded-3xl p-5 border border-[#2A2B45]">
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-4" style={{ fontFamily: "DMSans_500Medium" }}>
            Change Password
          </Text>
          <TextInput
            className="bg-[#16172A] text-white rounded-2xl px-4 py-4 text-sm mb-3 border border-[#2A2B45]"
            value={currentPw}
            onChangeText={setCurrentPw}
            placeholder="Current password"
            placeholderTextColor="#6B6B8A"
            secureTextEntry
            style={{ fontFamily: "DMSans_400Regular" }}
          />
          <TextInput
            className="bg-[#16172A] text-white rounded-2xl px-4 py-4 text-sm mb-3 border border-[#2A2B45]"
            value={newPw}
            onChangeText={setNewPw}
            placeholder="New password (min 6 chars)"
            placeholderTextColor="#6B6B8A"
            secureTextEntry
            style={{ fontFamily: "DMSans_400Regular" }}
          />
          <TextInput
            className="bg-[#16172A] text-white rounded-2xl px-4 py-4 text-sm mb-4 border border-[#2A2B45]"
            value={confirmPw}
            onChangeText={setConfirmPw}
            placeholder="Confirm new password"
            placeholderTextColor="#6B6B8A"
            secureTextEntry
            style={{ fontFamily: "DMSans_400Regular" }}
          />
          {pwError ? (
            <Text className="text-red-400 text-xs mb-3 text-center" style={{ fontFamily: "DMSans_400Regular" }}>{pwError}</Text>
          ) : null}
          {pwMsg ? (
            <Text className="text-green-400 text-xs mb-3 text-center" style={{ fontFamily: "DMSans_400Regular" }}>{pwMsg}</Text>
          ) : null}
          <TouchableOpacity
            onPress={handleChangePassword}
            disabled={savingPw}
            className="rounded-2xl py-4 items-center"
            style={{ backgroundColor: "#3B3B8F" }}
            activeOpacity={0.8}
          >
            {savingPw
              ? <ActivityIndicator color="white" />
              : <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>Update Password</Text>
            }
          </TouchableOpacity>
        </View>

        {/* Danger zone */}
        <View className="mx-5 bg-[#1E1F35] rounded-3xl p-5 border border-red-900/40">
          <Text className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-1" style={{ fontFamily: "DMSans_500Medium" }}>
            Danger Zone
          </Text>
          <Text className="text-[#6B6B8A] text-xs mb-4 leading-5" style={{ fontFamily: "DMSans_400Regular" }}>
            Permanently delete your account and all associated data. This action cannot be undone.
          </Text>
          <TouchableOpacity
            onPress={() => setShowDeleteModal(true)}
            className="rounded-2xl py-4 items-center border border-red-800/40"
            style={{ backgroundColor: "#2A1010" }}
            activeOpacity={0.8}
          >
            <Text className="text-red-400 font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>Delete Account</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Delete confirmation modal */}
      <Modal visible={showDeleteModal} transparent animationType="fade" onRequestClose={() => setShowDeleteModal(false)}>
        <View className="flex-1 justify-end" style={{ backgroundColor: "rgba(0,0,0,0.7)" }}>
          <View className="mx-4 mb-8 bg-[#1E1F35] rounded-3xl p-6 border border-[#2A2B45]">
            <Text className="text-white text-xl mb-2" style={{ fontFamily: "DMSerifDisplay_400Regular" }}>
              Delete Account?
            </Text>
            <Text className="text-[#6B6B8A] text-sm leading-6 mb-6" style={{ fontFamily: "DMSans_400Regular" }}>
              This will permanently erase your profile, focus history, habits, and all settings. This cannot be undone.
            </Text>
            <TouchableOpacity
              onPress={handleDeleteAccount}
              disabled={deleting}
              className="rounded-2xl py-4 items-center mb-3"
              style={{ backgroundColor: "#7F1D1D" }}
              activeOpacity={0.8}
            >
              {deleting
                ? <ActivityIndicator color="white" />
                : <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>Yes, Delete My Account</Text>
              }
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowDeleteModal(false)}
              disabled={deleting}
              className="rounded-2xl py-4 items-center border border-[#2A2B45]"
              style={{ backgroundColor: "#16172A" }}
              activeOpacity={0.8}
            >
              <Text className="text-[#6B6B8A] font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
