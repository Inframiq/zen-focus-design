import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, ArrowRight, Loader2 } from "lucide-react";

const API_URL = "http://localhost:8001/ai/chat";
const CHAR_INTERVAL_MS = 18;

interface Message {
  id: number;
  role: "user" | "ai";
  text: string;
}

const initialMessages: Message[] = [
  { id: 1, role: "ai", text: "Welcome back. Speak plainly. What needs your attention today?" },
];

const suggestedPrompts = [
  { label: "Help me focus",      icon: "◎" },
  { label: "Why am I distracted?", icon: "◉" },
  { label: "Plan my day",        icon: "◈" },
];


/* ── Thinking dots ── */
const ThinkingDots = () => (
  <div className="flex items-center gap-1.5 px-1 py-1">
    {[0, 1, 2].map((i) => (
      <motion.div
        key={i}
        className="w-2 h-2 rounded-full"
        style={{ background: "hsl(235 55% 42%)" }}
        animate={{ scale: [0.6, 1, 0.6], opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
      />
    ))}
  </div>
);

const AiMonkCoach = () => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const charQueue = useRef<string[]>([]);
  const typewriterRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeAiId = useRef<number | null>(null);
  const hasConversation = messages.length > 1;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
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
      charQueue.current.push(...("Could not reach the AI Monk. Is the server running?".split("")));
    }

    const waitAndFlush = () => {
      if (charQueue.current.length > 0) setTimeout(waitAndFlush, 100);
      else flushQueue(aiId);
    };
    setTimeout(waitAndFlush, 100);
  };

  return (
    <div className="min-h-screen max-w-md mx-auto flex flex-col" style={{ background: "hsl(40 20% 97%)" }}>

      {/* ── Compact header strip ── */}
      <div
        className="relative overflow-hidden flex-shrink-0 px-5 pt-12 pb-4"
        style={{
          background: "linear-gradient(135deg, hsl(235 55% 20%) 0%, hsl(252 48% 30%) 100%)",
          borderRadius: "0 0 2rem 2rem",
        }}
      >
        {/* Subtle amber glow top-right */}
        <div className="absolute -top-6 -right-6 w-36 h-36 pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(42 80% 55% / 0.2), transparent 65%)" }} />

        <div className="relative z-10 flex items-center gap-3">
          {/* Small orb */}
          <div className="relative flex-shrink-0 flex items-center justify-center" style={{ width: 44, height: 44 }}>
            {[1, 2].map((i) => (
              <motion.div key={i} className="absolute rounded-full"
                style={{ width: 28 + i * 12, height: 28 + i * 12, border: "1px solid rgba(255,255,255,0.1)" }}
                animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.1, 0.3] }}
                transition={{ duration: 2.8, repeat: Infinity, delay: i * 0.8, ease: "easeInOut" }}
              />
            ))}
            <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full"
              style={{ background: "linear-gradient(135deg, hsl(235 55% 42%), hsl(255 48% 58%))" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M12 3C12 3 8 7 8 11C8 13.2 9.8 15 12 15C14.2 15 16 13.2 16 11C16 7 12 3 12 3Z" fill="white" fillOpacity="0.9" />
                <path d="M5 10C5 10 3 13 5 15.5C6.2 17 8 17.5 9.5 16.5" stroke="white" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
                <path d="M19 10C19 10 21 13 19 15.5C17.8 17 16 17.5 14.5 16.5" stroke="white" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </div>
          </div>

          {/* Title + status */}
          <div className="flex-1">
            <h1 className="font-display text-lg text-white leading-tight">AI Monk</h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <motion.div className="w-1.5 h-1.5 rounded-full bg-green-400"
                animate={{ opacity: [1, 0.4, 1] }} transition={{ duration: 2, repeat: Infinity }} />
              <p className="text-white/40 text-xs font-body">
                {isStreaming ? "Reflecting…" : "Present"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Messages ── */}
      <div className="flex-1 overflow-y-auto px-5 pt-6 pb-4 space-y-5">

        {/* Empty / opening state — shown only when no conversation yet */}
        {!hasConversation && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="flex flex-col items-center text-center pt-6 pb-2 px-4"
          >
            <p className="font-display text-xl text-foreground leading-relaxed">
              "{messages[0].text}"
            </p>
            <div className="mt-4 w-10 h-px bg-border" />
          </motion.div>
        )}

        {/* Conversation messages */}
        <AnimatePresence initial={false}>
          {hasConversation && messages.map((msg, idx) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className={`flex items-end gap-2.5 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {/* Monk avatar dot */}
              {msg.role === "ai" && (
                <div className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center mb-0.5"
                  style={{ background: "linear-gradient(135deg, hsl(235 55% 42%), hsl(255 48% 58%))" }}>
                  <span className="text-white text-[10px]">✦</span>
                </div>
              )}

              <div
                className={`max-w-[78%] ${msg.role === "user"
                  ? "px-4 py-3 rounded-3xl rounded-br-md text-sm font-body leading-relaxed text-white"
                  : "px-4 py-3.5 rounded-3xl rounded-bl-md"
                }`}
                style={msg.role === "user" ? {
                  background: "linear-gradient(135deg, hsl(235 55% 28%), hsl(248 48% 40%))",
                } : {
                  background: "white",
                  boxShadow: "0 2px 12px -2px hsl(235 55% 28% / 0.08)",
                  borderLeft: "3px solid hsl(42 65% 58%)",
                }}
              >
                {msg.role === "ai" ? (
                  msg.text
                    ? <p className="font-display text-base text-foreground leading-relaxed">{msg.text}</p>
                    : <ThinkingDots />
                ) : (
                  <p className="text-sm font-body leading-relaxed">{msg.text}</p>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* ── Suggested prompts ── */}
      <AnimatePresence>
        {!isStreaming && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="px-5 pb-3 flex gap-2 overflow-x-auto scrollbar-hide"
          >
            {suggestedPrompts.map((p, i) => (
              <motion.button
                key={p.label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.07 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => sendMessage(p.label)}
                className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-body font-medium text-foreground transition-all"
                style={{
                  background: "white",
                  border: "1px solid hsl(35 20% 88%)",
                  boxShadow: "0 2px 8px -2px hsl(235 55% 28% / 0.07)",
                }}
              >
                <span className="text-accent text-[11px]">{p.icon}</span>
                {p.label}
                <ArrowRight className="w-3 h-3 text-muted-foreground/60" />
              </motion.button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Input ── */}
      <div className="px-4 pb-24">
        <div
          className="flex items-center gap-3 px-4 py-3 rounded-3xl"
          style={{
            background: "white",
            boxShadow: "0 4px 20px -4px hsl(235 55% 28% / 0.12)",
            border: "1px solid hsl(35 20% 90%)",
          }}
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage(input)}
            placeholder="Ask your mentor…"
            disabled={isStreaming}
            className="flex-1 bg-transparent text-sm font-body text-foreground placeholder:text-muted-foreground/60 focus:outline-none disabled:opacity-50 min-w-0"
          />
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || isStreaming}
            className="flex-shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center transition-all disabled:opacity-30"
            style={{
              background: input.trim() && !isStreaming
                ? "linear-gradient(135deg, hsl(235 55% 28%), hsl(248 48% 40%))"
                : "hsl(var(--muted))",
            }}
          >
            {isStreaming
              ? <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" />
              : <Send className="w-4 h-4 text-white" />
            }
          </motion.button>
        </div>
      </div>
    </div>
  );
};

export default AiMonkCoach;
