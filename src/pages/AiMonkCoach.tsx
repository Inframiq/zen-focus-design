import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

const API_URL = "http://localhost:8001/ai/chat";
const CHAR_INTERVAL_MS = 16;

interface Message {
  id: number;
  role: "user" | "ai";
  text: string;
}

const initialMessages: Message[] = [
  { id: 1, role: "ai", text: "Welcome back. Speak plainly. What needs your attention today?" },
];

const suggestedPrompts = [
  "Help me focus",
  "Why am I distracted?",
  "I keep procrastinating",
];

const ThinkingDots = () => (
  <div className="flex items-center gap-1.5">
    {[0, 1, 2].map((i) => (
      <motion.div
        key={i}
        className="w-1.5 h-1.5 rounded-full"
        style={{ background: "hsl(235 30% 65%)" }}
        animate={{ opacity: [0.3, 1, 0.3] }}
        transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.28, ease: "easeInOut" }}
      />
    ))}
  </div>
);

const STORAGE_KEY = "monk_chat_history";
const loadMessages = (): Message[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved) as Message[];
  } catch {}
  return initialMessages;
};

const AiMonkCoach = () => {
  const [messages, setMessages] = useState<Message[]>(loadMessages);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const charQueue = useRef<string[]>([]);
  const typewriterRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeAiId = useRef<number | null>(null);
  const hasConversation = messages.length > 1;

  const clearConversation = () => {
    stopTypewriter();
    charQueue.current = [];
    setIsStreaming(false);
    setMessages(initialMessages);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!isStreaming) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(messages)); } catch {}
    }
  }, [messages, isStreaming]);

  const startTypewriter = useCallback((aiId: number) => {
    if (typewriterRef.current) return;
    typewriterRef.current = setInterval(() => {
      if (charQueue.current.length === 0) return;
      const next = charQueue.current.shift()!;
      setMessages((prev) => prev.map((m) => m.id === aiId ? { ...m, text: m.text + next } : m));
    }, CHAR_INTERVAL_MS);
  }, []);

  const stopTypewriter = useCallback(() => {
    if (typewriterRef.current) { clearInterval(typewriterRef.current); typewriterRef.current = null; }
  }, []);

  const flushQueue = useCallback((aiId: number) => {
    const remaining = charQueue.current.splice(0).join("");
    if (remaining) setMessages((prev) => prev.map((m) => m.id === aiId ? { ...m, text: m.text + remaining } : m));
    stopTypewriter();
    setIsStreaming(false);
  }, [stopTypewriter]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isStreaming) return;
    const userMsg: Message = { id: Date.now(), role: "user", text };
    const aiId = Date.now() + 1;
    activeAiId.current = aiId;
    charQueue.current = [];
    setMessages((prev) => [...prev, userMsg, { id: aiId, role: "ai", text: "" }]);
    setInput("");
    setIsStreaming(true);
    startTypewriter(aiId);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token ?? "";
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: text, history: messages.map((m) => ({ role: m.role, text: m.text })) }),
      });
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let leftover = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const raw = leftover + decoder.decode(value, { stream: true });
        const lines = raw.split("\n");
        leftover = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.error) charQueue.current.push(...("Something went wrong.".split("")));
            else if (!parsed.done && parsed.chunk) charQueue.current.push(...parsed.chunk.split(""));
          } catch {}
        }
      }
    } catch {
      charQueue.current.push(...("Could not reach the monk.".split("")));
    }

    const waitAndFlush = () => {
      if (charQueue.current.length > 0) setTimeout(waitAndFlush, 100);
      else flushQueue(aiId);
    };
    setTimeout(waitAndFlush, 100);
  };

  return (
    <div
      className="min-h-screen max-w-md mx-auto flex flex-col"
      style={{ background: "hsl(36 28% 96%)" }}
    >
      {/* ── Soft top glow ── */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 h-64"
        style={{ background: "radial-gradient(ellipse 80% 60% at 50% 0%, hsl(42 70% 72% / 0.18), transparent)" }}
      />

      {/* ── Header ── */}
      <div className="relative flex-shrink-0 px-6 pt-14 pb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{
                background: "linear-gradient(145deg, hsl(235 52% 26%), hsl(250 46% 40%))",
                boxShadow: "0 4px 14px -3px hsl(235 50% 30% / 0.4)",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
                <circle cx="10" cy="6.5" r="3.8" fill="white" fillOpacity="0.9" />
                <path d="M3.5 17C3.5 13.5 6.5 11 10 11C13.5 11 16.5 13.5 16.5 17" stroke="white" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <p className="font-display text-xl leading-none" style={{ color: "hsl(235 40% 15%)" }}>
                The Monk
              </p>
              <div className="flex items-center gap-1.5 mt-1.5">
                <motion.div
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: "hsl(145 52% 44%)" }}
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 2.5, repeat: Infinity }}
                />
                <span className="text-[11px] font-body" style={{ color: "hsl(235 15% 55%)" }}>
                  {isStreaming ? "reflecting…" : "present"}
                </span>
              </div>
            </div>
          </div>

          {hasConversation && (
            <motion.button
              whileTap={{ scale: 0.88 }}
              onClick={clearConversation}
              className="w-8 h-8 rounded-xl flex items-center justify-center"
              style={{ background: "hsl(36 20% 90%)" }}
            >
              <Trash2 className="w-3.5 h-3.5" style={{ color: "hsl(235 15% 52%)" }} />
            </motion.button>
          )}
        </div>

        {/* Divider */}
        <div className="mt-5 h-px" style={{ background: "linear-gradient(to right, transparent, hsl(36 22% 83%), transparent)" }} />
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-5 pb-4 space-y-3.5">

        {/* Opening state */}
        {!hasConversation && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="px-1"
          >
            {/* Opening message card */}
            <div
              className="px-5 py-5 rounded-2xl"
              style={{
                background: "rgba(255, 253, 249, 0.95)",
                boxShadow: "0 2px 8px -1px hsl(235 30% 25% / 0.1), 0 10px 28px -6px hsl(235 30% 25% / 0.1), 0 1px 2px hsl(235 30% 25% / 0.05)",
                border: "1px solid hsl(36 25% 91%)",
              }}
            >
              <p className="font-body text-sm leading-relaxed" style={{ color: "hsl(235 35% 16%)" }}>
                {messages[0].text}
              </p>
            </div>

            {/* Prompts */}
            <div className="mt-7 flex flex-col gap-2">
              <p className="text-[10px] tracking-[0.2em] uppercase font-body mb-1" style={{ color: "hsl(235 15% 58%)" }}>
                Begin here
              </p>
              {suggestedPrompts.map((p, i) => (
                <motion.button
                  key={p}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.25 + i * 0.08 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => sendMessage(p)}
                  className="flex items-center justify-between px-4 py-3 rounded-2xl text-left"
                  style={{
                    background: "rgba(255,252,248,0.9)",
                    border: "1px solid hsl(36 22% 87%)",
                    boxShadow: "0 1px 6px -1px hsl(235 25% 28% / 0.07)",
                  }}
                >
                  <span className="text-sm font-body" style={{ color: "hsl(235 30% 22%)" }}>{p}</span>
                  <span className="text-xs" style={{ color: "hsl(42 55% 52%)" }}>→</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {/* Conversation */}
        <AnimatePresence initial={false}>
          {hasConversation && messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              {msg.role === "ai" ? (
                /* Monk — elevated card */
                <div className="flex items-start gap-3">
                  <div
                    className="flex-shrink-0 mt-3.5 w-1.5 h-1.5 rounded-full"
                    style={{ background: "hsl(42 62% 54%)" }}
                  />
                  <div
                    className="flex-1 px-5 py-4 rounded-2xl"
                    style={{
                      background: "rgba(255, 253, 249, 0.98)",
                      boxShadow: "0 2px 8px -1px hsl(235 30% 25% / 0.1), 0 10px 28px -6px hsl(235 30% 25% / 0.1), 0 1px 2px hsl(235 30% 25% / 0.05)",
                      border: "1px solid hsl(36 25% 92%)",
                    }}
                  >
                    {msg.text
                      ? <p className="font-body text-sm leading-relaxed" style={{ color: "hsl(235 30% 16%)" }}>
                          {msg.text}
                        </p>
                      : <ThinkingDots />
                    }
                  </div>
                </div>
              ) : (
                /* User — right-aligned card */
                <div className="flex justify-end">
                  <div
                    className="px-4 py-3 rounded-2xl"
                    style={{
                      background: "hsl(235 48% 26%)",
                      boxShadow: "0 2px 8px -1px hsl(235 50% 22% / 0.25), 0 10px 28px -6px hsl(235 50% 22% / 0.2), 0 1px 2px hsl(235 50% 22% / 0.1)",
                      maxWidth: "70%",
                    }}
                  >
                    <p className="text-sm font-body leading-relaxed" style={{ color: "hsl(36 35% 93%)" }}>
                      {msg.text}
                    </p>
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        <div ref={bottomRef} />
      </div>

      {/* ── Input ── */}
      <div className="px-4 pb-24 pt-2">
        <div
          className="flex items-center gap-2.5 px-4 py-3 rounded-3xl"
          style={{
            background: "rgba(255, 253, 248, 0.95)",
            border: "1px solid hsl(36 22% 86%)",
            boxShadow: "0 2px 20px -4px hsl(235 30% 28% / 0.1)",
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage(input)}
            placeholder="Speak plainly…"
            disabled={isStreaming}
            className="flex-1 bg-transparent text-sm font-body focus:outline-none disabled:opacity-40 min-w-0"
            style={{ color: "hsl(235 30% 18%)" }}
          />
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || isStreaming}
            className="flex-shrink-0 w-9 h-9 rounded-2xl flex items-center justify-center"
            style={{
              background: input.trim() && !isStreaming
                ? "hsl(235 48% 26%)"
                : "hsl(36 18% 90%)",
              boxShadow: input.trim() && !isStreaming
                ? "0 3px 12px -3px hsl(235 50% 30% / 0.4)"
                : "none",
              opacity: !input.trim() && !isStreaming ? 0.5 : 1,
              transition: "all 0.2s ease",
            }}
          >
            {isStreaming
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: "hsl(235 15% 55%)" }} />
              : <Send className="w-3.5 h-3.5 text-white" />
            }
          </motion.button>
        </div>
      </div>
    </div>
  );
};

export default AiMonkCoach;
