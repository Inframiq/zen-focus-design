import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/lib/auth-context";
import { apiFetch } from "@/lib/api";
import { storage, STORAGE_KEYS } from "@/lib/storage";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const STARTERS = [
  "I'm struggling to focus today",
  "Help me build a morning routine",
  "How do I reduce screen time?",
  "I need motivation",
];

const INITIAL_MESSAGE: Message = {
  id: "0",
  role: "assistant",
  content: "Namaste. I am your AI monk coach. How can I guide you toward clarity and focus today?",
};

export default function CoachScreen() {
  const { session } = useAuth();
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  // Load persisted history on mount
  useEffect(() => {
    storage.get<Message[]>(STORAGE_KEYS.COACH_HISTORY).then((saved) => {
      if (saved && saved.length > 0) setMessages(saved);
    });
  }, []);

  // Persist history whenever messages change (skip initial single-message state)
  useEffect(() => {
    if (messages.length > 1) {
      storage.set(STORAGE_KEYS.COACH_HISTORY, messages.slice(-60));
    }
  }, [messages]);

  const clearHistory = () => {
    storage.remove(STORAGE_KEYS.COACH_HISTORY);
    setMessages([INITIAL_MESSAGE]);
  };

  const send = async (text: string) => {
    if (!text.trim() || loading || !session?.access_token) return;
    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: text.trim(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const r = await apiFetch("/ai/coach", session.access_token, {
        method: "POST",
        body: JSON.stringify({
          message: text.trim(),
          history: messages.slice(-10),
        }),
      });
      if (r.ok) {
        const data = await r.json();
        const assistantMsg: Message = {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: data.response ?? data.message ?? "The monk reflects...",
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch {}
    setLoading(false);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const renderMessage = ({ item }: { item: Message }) => (
    <View
      className={`mx-4 mb-3 max-w-[85%] rounded-2xl px-4 py-3 ${
        item.role === "user" ? "self-end bg-indigo-700" : "self-start bg-[#1E1F35]"
      }`}
    >
      <Text
        className="text-white text-sm leading-6"
        style={{ fontFamily: "DMSans_400Regular" }}
      >
        {item.content}
      </Text>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-[#0F0F1A]" edges={["top"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
        keyboardVerticalOffset={0}
      >
        {/* Header */}
        <View className="px-5 pt-4 pb-3 border-b border-[#2A2B45] flex-row items-end justify-between">
          <View>
            <Text
              className="text-[#6B6B8A] text-xs uppercase tracking-widest mb-0.5"
              style={{ fontFamily: "DMSans_500Medium" }}
            >
              Monk Mode
            </Text>
            <Text
              className="text-white text-2xl"
              style={{ fontFamily: "DMSerifDisplay_400Regular" }}
            >
              AI Coach
            </Text>
          </View>
          {messages.length > 1 && (
            <TouchableOpacity onPress={clearHistory} className="pb-1">
              <Text className="text-[#6B6B8A] text-xs" style={{ fontFamily: "DMSans_400Regular" }}>
                Clear
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: 8 }}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
          ListFooterComponent={
            loading ? (
              <View className="flex-row items-center gap-2 mx-4 mb-3 bg-[#1E1F35] rounded-2xl px-4 py-3 self-start">
                <ActivityIndicator size="small" color="#5B5BD6" />
                <Text className="text-[#6B6B8A] text-sm" style={{ fontFamily: "DMSans_400Regular" }}>
                  Reflecting...
                </Text>
              </View>
            ) : null
          }
        />

        {/* Starters (only when only greeting shown) */}
        {messages.length === 1 && (
          <View className="px-4 pb-2 flex-row flex-wrap gap-2">
            {STARTERS.map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => send(s)}
                className="rounded-2xl px-3 py-2 border border-[#2A2B45] bg-[#1E1F35]"
                activeOpacity={0.7}
              >
                <Text className="text-[#6B6B8A] text-xs" style={{ fontFamily: "DMSans_400Regular" }}>
                  {s}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Input */}
        <View className="flex-row items-end gap-2 px-4 py-3 border-t border-[#2A2B45]">
          <TextInput
            className="flex-1 bg-[#1E1F35] text-white rounded-2xl px-4 py-3 text-sm"
            placeholder="Ask the monk..."
            placeholderTextColor="#6B6B8A"
            value={input}
            onChangeText={setInput}
            multiline
            maxLength={500}
            style={{ fontFamily: "DMSans_400Regular", maxHeight: 120 }}
            onSubmitEditing={() => send(input)}
          />
          <TouchableOpacity
            onPress={() => send(input)}
            disabled={!input.trim() || loading}
            className="rounded-2xl px-4 py-3"
            style={{
              backgroundColor: input.trim() && !loading ? "#3B3B8F" : "#2A2B45",
            }}
            activeOpacity={0.8}
          >
            <Text className="text-white font-semibold" style={{ fontFamily: "DMSans_600SemiBold" }}>
              ↑
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
