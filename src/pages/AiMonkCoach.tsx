import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Message {
  id: number;
  role: "user" | "ai";
  text: string;
}

const initialMessages: Message[] = [
  {
    id: 1,
    role: "ai",
    text: "Welcome back. I notice you've been consistent this week. How are you feeling about your focus today?",
  },
];

const suggestedPrompts = ["Help me focus", "Why am I distracted?", "Plan my day"];

const AiMonkCoach = () => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");

  const sendMessage = (text: string) => {
    if (!text.trim()) return;
    const userMsg: Message = { id: Date.now(), role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    // Simulated AI response
    setTimeout(() => {
      const responses = [
        "You seem distracted today. Would you like a short focus session?",
        "Let's start with a 10-minute reading session to ease into focus.",
        "Take a deep breath. Discipline is built one moment at a time.",
        "Your attention score has been improving. Keep going.",
      ];
      const aiMsg: Message = {
        id: Date.now() + 1,
        role: "ai",
        text: responses[Math.floor(Math.random() * responses.length)],
      };
      setMessages((prev) => [...prev, aiMsg]);
    }, 1200);
  };

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto flex flex-col">
      {/* Header */}
      <div className="px-6 pt-8 pb-4 text-center">
        <div className="w-12 h-12 rounded-full gradient-primary mx-auto mb-3 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-primary-foreground" />
        </div>
        <h1 className="font-display text-xl text-foreground">AI Monk</h1>
        <p className="text-muted-foreground text-xs font-body mt-1">Your focus companion</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 pb-4 space-y-4">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm font-body leading-relaxed ${
                  msg.role === "user"
                    ? "gradient-primary text-primary-foreground rounded-br-md"
                    : "bg-card text-card-foreground rounded-bl-md shadow-card"
                }`}
              >
                {msg.text}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Suggested prompts */}
      <div className="px-5 pb-3 flex gap-2 overflow-x-auto">
        {suggestedPrompts.map((prompt) => (
          <button
            key={prompt}
            onClick={() => sendMessage(prompt)}
            className="flex-shrink-0 px-4 py-2 rounded-full bg-card text-foreground text-xs font-body shadow-card hover:shadow-soft transition-shadow border border-border"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input area */}
      <div className="px-5 pb-8 flex items-center gap-3">
        <div className="flex-1 relative">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage(input)}
            placeholder="Ask your mentor..."
            className="w-full px-4 py-3 rounded-full bg-card border border-border text-sm font-body text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {input.trim() ? (
          <Button
            size="icon"
            className="rounded-full w-12 h-12 gradient-primary text-primary-foreground flex-shrink-0"
            onClick={() => sendMessage(input)}
          >
            <Send className="w-4 h-4" />
          </Button>
        ) : (
          <motion.button
            whileTap={{ scale: 0.9 }}
            className="w-12 h-12 rounded-full bg-accent/20 border-2 border-accent flex items-center justify-center flex-shrink-0"
          >
            <Mic className="w-5 h-5 text-accent-foreground" />
          </motion.button>
        )}
      </div>
    </div>
  );
};

export default AiMonkCoach;
