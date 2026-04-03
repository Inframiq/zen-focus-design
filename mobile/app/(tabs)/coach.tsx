import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import Svg, { Circle, Path } from "react-native-svg";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { storage, STORAGE_KEYS } from "@/lib/storage";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const SUGGESTED = [
  "Help me focus",
  "Why am I distracted?",
  "I keep procrastinating",
];

const INITIAL: Message = {
  id: "0",
  role: "assistant",
  content: "Welcome back. Speak plainly. What needs your attention today?",
};

export default function CoachScreen() {
  const { session } = useAuth();
  const [messages, setMessages] = useState<Message[]>([INITIAL]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    storage.get<Message[]>(STORAGE_KEYS.COACH_HISTORY).then((saved) => {
      if (saved && saved.length > 0) setMessages(saved);
    });
  }, []);

  useEffect(() => {
    if (messages.length > 1) {
      storage.set(STORAGE_KEYS.COACH_HISTORY, messages.slice(-60));
    }
  }, [messages]);

  const clearHistory = () => {
    storage.remove(STORAGE_KEYS.COACH_HISTORY);
    setMessages([INITIAL]);
  };

  const send = async (text: string) => {
    if (!text.trim() || loading || !session?.access_token) return;
    const userMsg: Message = { id: Date.now().toString(), role: "user", content: text.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    try {
      const r = await apiFetch("/ai/coach", session.access_token, {
        method: "POST",
        body: JSON.stringify({ message: text.trim(), history: messages.slice(-10) }),
      });
      const data = r.ok ? await r.json() : null;
      setMessages((prev) => [...prev, {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data?.response ?? data?.message ?? "The monk is unreachable right now. Return when the connection is restored.",
      }]);
    } catch {
      setMessages((prev) => [...prev, {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: "The monk is unreachable right now. Return when the connection is restored.",
      }]);
    }
    setLoading(false);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const hasConversation = messages.length > 1;

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === "user";
    return (
      <View style={{ paddingHorizontal: 20, marginBottom: 12, alignItems: isUser ? "flex-end" : "flex-start" }}>
        {!isUser && (
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, maxWidth: "85%" }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#E8A838", marginTop: 16, flexShrink: 0 }} />
            <View style={{
              flex: 1, paddingHorizontal: 20, paddingVertical: 16, borderRadius: 20,
              backgroundColor: "rgba(255,253,249,0.98)",
              shadowColor: "#171534", shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.38, shadowRadius: 7, elevation: 18,
              borderWidth: 1, borderColor: "rgba(232,222,210,0.6)",
            }}>
              <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: "#171534", lineHeight: 22 }}>
                {item.content}
              </Text>
            </View>
          </View>
        )}
        {isUser && (
          <View style={{
            maxWidth: "75%", paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20,
            backgroundColor: "hsl(235, 48%, 26%)",
            shadowColor: "#171534", shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.50, shadowRadius: 6, elevation: 20,
          }}>
            <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: "rgba(255,248,235,0.95)", lineHeight: 22 }}>
              {item.content}
            </Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "hsl(36, 28%, 96%)" }} edges={["top"]}>
      {/* Soft top glow */}
      <View style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 200,
        backgroundColor: "transparent",
        // Can't do radial gradients in RN without a lib, so we just skip it
      }} pointerEvents="none" />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        {/* Header */}
        <View style={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {/* Avatar — gradient box with SVG person (matches web) */}
              <View style={{
                width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center",
                backgroundColor: "#221B6B",
                shadowColor: "#221B6B", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 6,
              }}>
                <Svg width={14} height={14} viewBox="0 0 20 20" fill="none">
                  <Circle cx="10" cy="6.5" r="3.8" fill="white" fillOpacity="0.9" />
                  <Path d="M3.5 17C3.5 13.5 6.5 11 10 11C13.5 11 16.5 13.5 16.5 17" stroke="white" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
                </Svg>
              </View>
              <View>
                <Text style={{ fontFamily: "DMSerifDisplay_400Regular", fontSize: 20, color: "#171534", lineHeight: 24 }}>
                  The Monk
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: loading ? "#E8A838" : "#22C55E" }} />
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 11, color: "#6D6B80" }}>
                    {loading ? "reflecting…" : "present"}
                  </Text>
                </View>
              </View>
            </View>
            {hasConversation && (
              <TouchableOpacity
                onPress={clearHistory}
                style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: "hsl(36, 20%, 90%)", alignItems: "center", justifyContent: "center" }}
              >
                <Feather name="trash-2" size={14} color="#6D6B80" />
              </TouchableOpacity>
            )}
          </View>
          {/* Divider */}
          <View style={{ marginTop: 16, height: 1, backgroundColor: "rgba(180,160,130,0.25)" }} />
        </View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 8 }}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={
            !hasConversation ? (
              <View style={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16 }}>
                {/* Opening card */}
                <View style={{
                  paddingHorizontal: 20, paddingVertical: 20, borderRadius: 20,
                  backgroundColor: "rgba(255,253,249,0.95)",
                  shadowColor: "#171534", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.35, shadowRadius: 7, elevation: 18,
                  borderWidth: 1, borderColor: "rgba(232,222,210,0.6)",
                  marginBottom: 24,
                }}>
                  <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: "#171534", lineHeight: 22 }}>
                    {INITIAL.content}
                  </Text>
                </View>
                {/* Suggested prompts */}
                <Text style={{ fontFamily: "DMSans_500Medium", fontSize: 10, color: "#6D6B80", letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>
                  Begin here
                </Text>
                {SUGGESTED.map((p) => (
                  <TouchableOpacity
                    key={p}
                    onPress={() => send(p)}
                    style={{
                      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                      paddingHorizontal: 16, paddingVertical: 14, borderRadius: 18, marginBottom: 8,
                      backgroundColor: "rgba(255,252,248,0.9)",
                      borderWidth: 1, borderColor: "rgba(200,185,165,0.5)",
                      shadowColor: "#171534", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.30, shadowRadius: 4, elevation: 10,
                    }}
                    activeOpacity={0.7}
                  >
                    <Text style={{ fontFamily: "DMSans_400Regular", fontSize: 14, color: "#171534" }}>{p}</Text>
                    <Text style={{ color: "#E8A838", fontSize: 14 }}>→</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null
          }
          ListFooterComponent={
            loading ? (
              <View style={{ paddingHorizontal: 20, marginBottom: 8, flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#E8A838", marginTop: 16, flexShrink: 0 }} />
                <View style={{
                  paddingHorizontal: 20, paddingVertical: 16, borderRadius: 20,
                  backgroundColor: "rgba(255,253,249,0.98)",
                  borderWidth: 1, borderColor: "rgba(232,222,210,0.6)",
                  flexDirection: "row", gap: 6, alignItems: "center",
                }}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: "#6D6B80", opacity: 0.6 }} />
                  ))}
                </View>
              </View>
            ) : null
          }
        />

        {/* Input */}
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, paddingTop: 8 }}>
          <View style={{
            flexDirection: "row", alignItems: "flex-end", gap: 10,
            paddingHorizontal: 16, paddingVertical: 12, borderRadius: 24,
            backgroundColor: "rgba(255,253,248,0.95)",
            borderWidth: 1, borderColor: "rgba(200,185,165,0.5)",
            shadowColor: "#171534", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.30, shadowRadius: 6, elevation: 12,
          }}>
            <TextInput
              style={{
                flex: 1, fontFamily: "DMSans_400Regular", fontSize: 14,
                color: "#171534", maxHeight: 100, paddingTop: 2,
              }}
              placeholder="Speak plainly…"
              placeholderTextColor="#6D6B80"
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
              onSubmitEditing={() => send(input)}
            />
            <TouchableOpacity
              onPress={() => send(input)}
              disabled={!input.trim() || loading}
              style={{
                width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center",
                backgroundColor: input.trim() && !loading ? "hsl(235, 48%, 26%)" : "hsl(36, 18%, 90%)",
                opacity: !input.trim() && !loading ? 0.5 : 1,
              }}
              activeOpacity={0.8}
            >
              {loading
                ? <ActivityIndicator size="small" color="#6D6B80" />
                : <Feather name="send" size={14} color={input.trim() ? "#FFFFFF" : "#6D6B80"} />
              }
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
