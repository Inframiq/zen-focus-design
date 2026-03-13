import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RefreshCw, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

interface Thought {
  quote: string;
  author: string;
  read: string;
  ai?: boolean;
}

const THOUGHTS: Thought[] = [
  // Focus & Attention
  { quote: "Where attention goes, life follows.", author: "Ancient Proverb", read: "15 sec" },
  { quote: "One hour of deep focus is worth five hours of scattered effort.", author: "Cal Newport", read: "20 sec" },
  { quote: "Distraction is the enemy of vision.", author: "T.D. Jakes", read: "15 sec" },
  { quote: "The ability to focus is a superpower in a world designed to distract you.", author: "Unknown", read: "20 sec" },
  { quote: "Your attention is your most precious resource. Guard it.", author: "Unknown", read: "15 sec" },
  { quote: "Energy flows where intention goes.", author: "T. Harv Eker", read: "15 sec" },
  { quote: "Focused, deliberate practice beats scattered effort every single time.", author: "Cal Newport", read: "20 sec" },
  { quote: "The successful warrior is the average man with laser-like focus.", author: "Bruce Lee", read: "20 sec" },
  { quote: "Do one thing at a time, and while doing it put your whole soul into it.", author: "Swami Vivekananda", read: "25 sec" },
  { quote: "The mind is sharpened by a single point of focus, not a thousand.", author: "Unknown", read: "20 sec" },

  // Discipline
  { quote: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln", read: "25 sec" },
  { quote: "You will never always be motivated. You have to learn to be disciplined.", author: "Unknown", read: "20 sec" },
  { quote: "The price of discipline is always less than the pain of regret.", author: "Nido Qubein", read: "20 sec" },
  { quote: "Small disciplines repeated consistently lead to great achievements over time.", author: "John Maxwell", read: "25 sec" },
  { quote: "Discipline is the bridge between goals and accomplishments.", author: "Jim Rohn", read: "20 sec" },
  { quote: "Self-discipline begins with mastery of your thoughts.", author: "Napoleon Hill", read: "20 sec" },
  { quote: "We don't rise to the level of our goals. We fall to the level of our systems.", author: "James Clear", read: "25 sec" },
  { quote: "Discipline is not a punishment. It is the path to freedom.", author: "Unknown", read: "20 sec" },
  { quote: "The more disciplined you become, the easier life gets.", author: "Steve Pavlina", read: "15 sec" },
  { quote: "No man is free who cannot command himself.", author: "Epictetus", read: "15 sec" },

  // Habits & Consistency
  { quote: "We are what we repeatedly do. Excellence is not an act but a habit.", author: "Aristotle", read: "25 sec" },
  { quote: "Every action you take is a vote for the person you wish to become.", author: "James Clear", read: "20 sec" },
  { quote: "Motivation gets you started. Habit keeps you going.", author: "Jim Ryun", read: "15 sec" },
  { quote: "The secret of your future is hidden in your daily routine.", author: "Mike Murdock", read: "20 sec" },
  { quote: "First forget inspiration. Habit is more dependable.", author: "Octavia Butler", read: "15 sec" },
  { quote: "Champions don't do extraordinary things. They do ordinary things, extraordinarily well.", author: "Chuck Noll", read: "25 sec" },
  { quote: "A river cuts through rock not because of power but because of persistence.", author: "Jim Watkins", read: "20 sec" },
  { quote: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier", read: "20 sec" },
  { quote: "You do not decide your future. You decide your habits, and your habits decide your future.", author: "F.M. Alexander", read: "30 sec" },
  { quote: "Consistency is the hallmark of the unimaginative.", author: "Oscar Wilde", read: "15 sec" },

  // Goals & Purpose
  { quote: "Clarity precedes mastery. Know your target before you pull the string.", author: "Robin Sharma", read: "20 sec" },
  { quote: "A goal without a plan is just a wish.", author: "Antoine de Saint-Exupéry", read: "15 sec" },
  { quote: "Your future is created by what you do today, not tomorrow.", author: "Robert Kiyosaki", read: "20 sec" },
  { quote: "The man who moves a mountain begins by carrying away small stones.", author: "Confucius", read: "20 sec" },
  { quote: "Don't count the days, make the days count.", author: "Muhammad Ali", read: "15 sec" },
  { quote: "Great things are not done by impulse, but by a series of small things brought together.", author: "Vincent Van Gogh", read: "25 sec" },
  { quote: "Begin with the end in mind.", author: "Stephen Covey", read: "10 sec" },
  { quote: "The difference between a dream and a goal is a deadline.", author: "Unknown", read: "15 sec" },
  { quote: "What you do today can improve all your tomorrows.", author: "Ralph Marston", read: "15 sec" },
  { quote: "Without commitment, you'll never start. Without consistency, you'll never finish.", author: "Denzel Washington", read: "25 sec" },

  // Mind & Mindset
  { quote: "The mind is everything. What you think, you become.", author: "Buddha", read: "15 sec" },
  { quote: "Whether you think you can, or you think you can't — you're right.", author: "Henry Ford", read: "20 sec" },
  { quote: "Your mindset is the lens through which you see every opportunity.", author: "Unknown", read: "20 sec" },
  { quote: "Silence your mind. Sharpen your focus. Execute.", author: "Unknown", read: "15 sec" },
  { quote: "The quieter you become, the more you can hear.", author: "Ram Dass", read: "15 sec" },
  { quote: "You can't always control what happens. You can always control how you respond.", author: "Marcus Aurelius", read: "25 sec" },
  { quote: "Peace comes from within. Do not seek it without.", author: "Buddha", read: "15 sec" },
  { quote: "An undisciplined mind is a liability. A disciplined mind is an asset.", author: "Unknown", read: "20 sec" },
  { quote: "Master your mind or it will master you.", author: "Unknown", read: "15 sec" },
  { quote: "The obstacle is the way.", author: "Marcus Aurelius", read: "10 sec" },

  // Action & Execution
  { quote: "Ideas not coupled with action will never grow bigger than the brain cell they occupy.", author: "Arnold Glasow", read: "25 sec" },
  { quote: "Done is better than perfect.", author: "Sheryl Sandberg", read: "10 sec" },
  { quote: "The best time to plant a tree was twenty years ago. The second best time is now.", author: "Chinese Proverb", read: "25 sec" },
  { quote: "Act as if what you do makes a difference. It does.", author: "William James", read: "20 sec" },
  { quote: "You miss 100% of the shots you don't take.", author: "Wayne Gretzky", read: "15 sec" },
  { quote: "Inaction breeds doubt and fear. Action breeds confidence and courage.", author: "Dale Carnegie", read: "25 sec" },
  { quote: "The only way out is through.", author: "Robert Frost", read: "10 sec" },
  { quote: "Start where you are. Use what you have. Do what you can.", author: "Arthur Ashe", read: "20 sec" },
  { quote: "Even the longest journey begins with a single step.", author: "Lao Tzu", read: "15 sec" },
  { quote: "Progress, not perfection.", author: "Unknown", read: "10 sec" },

  // Time & Priorities
  { quote: "It's not about having time. It's about making time.", author: "Unknown", read: "15 sec" },
  { quote: "Win the morning, win the day.", author: "Tim Ferriss", read: "10 sec" },
  { quote: "Time is the one resource you can never get back.", author: "Unknown", read: "15 sec" },
  { quote: "Lack of direction, not lack of time, is the problem.", author: "Zig Ziglar", read: "20 sec" },
  { quote: "What gets scheduled, gets done.", author: "Michael Hyatt", read: "10 sec" },
  { quote: "Guard your time fiercely. It is the currency of greatness.", author: "Unknown", read: "20 sec" },
  { quote: "The key is not to prioritize what's on your schedule but to schedule your priorities.", author: "Stephen Covey", read: "25 sec" },
  { quote: "Ordinary people think merely of spending time. Great people think of using it.", author: "Arthur Schopenhauer", read: "25 sec" },
  { quote: "You have exactly the same 24 hours that Newton, Da Vinci, and Einstein had.", author: "Unknown", read: "20 sec" },
  { quote: "Someday is not a day of the week.", author: "Janet Dailey", read: "10 sec" },

  // Resilience & Effort
  { quote: "Fall seven times, stand up eight.", author: "Japanese Proverb", read: "15 sec" },
  { quote: "Hard work beats talent when talent doesn't work hard.", author: "Tim Notke", read: "20 sec" },
  { quote: "Strength does not come from winning. It comes from struggle.", author: "Arnold Schwarzenegger", read: "20 sec" },
  { quote: "The harder you work for something, the greater you'll feel when you achieve it.", author: "Unknown", read: "20 sec" },
  { quote: "Push yourself because no one else is going to do it for you.", author: "Unknown", read: "15 sec" },
  { quote: "Comfort is the enemy of growth.", author: "P.T. Barnum", read: "10 sec" },
  { quote: "Pain is temporary. Quitting lasts forever.", author: "Lance Armstrong", read: "15 sec" },
  { quote: "The difference between ordinary and extraordinary is that little extra.", author: "Jimmy Johnson", read: "20 sec" },
  { quote: "Do something today that your future self will thank you for.", author: "Sean Patrick Flanery", read: "20 sec" },
  { quote: "It always seems impossible until it's done.", author: "Nelson Mandela", read: "15 sec" },

  // Deep Work & Flow
  { quote: "Deep work is the superpower of the 21st century.", author: "Cal Newport", read: "15 sec" },
  { quote: "Flow state is not found — it is built through deliberate practice.", author: "Mihaly Csikszentmihalyi", read: "25 sec" },
  { quote: "The ability to perform deep work is becoming increasingly rare. Develop it.", author: "Cal Newport", read: "20 sec" },
  { quote: "Busyness is a form of laziness — lazy thinking and indiscriminate action.", author: "Tim Ferriss", read: "25 sec" },
  { quote: "Stop multitasking. Single-tasking is the new superpower.", author: "Unknown", read: "15 sec" },
  { quote: "The shallows keep you busy. The depths make you great.", author: "Unknown", read: "15 sec" },
  { quote: "Your phone is a slot machine. Your goals are your fortune. Choose wisely.", author: "Unknown", read: "20 sec" },
  { quote: "What you protect is what you become.", author: "Unknown", read: "10 sec" },
  { quote: "Boredom is the beginning of creativity. Embrace it.", author: "Unknown", read: "15 sec" },
  { quote: "The best ideas come when you are not staring at a screen.", author: "Unknown", read: "20 sec" },

  // Identity & Character
  { quote: "Be more concerned with your character than your reputation.", author: "John Wooden", read: "20 sec" },
  { quote: "The man who has no inner life is a slave to his surroundings.", author: "Henri Frédéric Amiel", read: "20 sec" },
  { quote: "You are the author of your own story. Write it with intention.", author: "Unknown", read: "20 sec" },
  { quote: "Character is what you do when no one is watching.", author: "John Wooden", read: "15 sec" },
  { quote: "Build the person who can achieve the goal, and the goal becomes inevitable.", author: "Unknown", read: "25 sec" },
  { quote: "Identity shapes behavior. Change who you are, and what you do will follow.", author: "James Clear", read: "20 sec" },
  { quote: "Your environment is a mirror of your priorities.", author: "Unknown", read: "15 sec" },
  { quote: "You become the average of the five habits you repeat most.", author: "Unknown", read: "20 sec" },
  { quote: "Integrity is doing the right thing even when no one will ever know.", author: "Unknown", read: "20 sec" },
  { quote: "The strongest version of you was forged in the hardest moments.", author: "Unknown", read: "20 sec" },
];

function pickRandom(exclude?: number): number {
  let idx: number;
  do { idx = Math.floor(Math.random() * THOUGHTS.length); } while (idx === exclude);
  return idx;
}

function getDailyIndex(): number {
  const today = new Date().toDateString();
  const stored = sessionStorage.getItem("monkThoughtDate");
  if (stored === today) {
    const idx = parseInt(sessionStorage.getItem("monkThoughtIdx") ?? "-1", 10);
    if (idx >= 0) return idx;
  }
  const idx = pickRandom();
  sessionStorage.setItem("monkThoughtDate", today);
  sessionStorage.setItem("monkThoughtIdx", String(idx));
  return idx;
}

const MonkThought = () => {
  const { session } = useAuth();
  const [thoughts, setThoughts] = useState<Thought[]>(THOUGHTS);
  const [index, setIndex] = useState(() => getDailyIndex());
  const [direction, setDirection] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const hasFetchedAI = useRef(false);

  const thought = thoughts[index];

  // Silently fetch an AI thought once per session and prepend it to the pool
  useEffect(() => {
    const token = session?.access_token;
    if (!token || hasFetchedAI.current) return;
    hasFetchedAI.current = true;
    setAiLoading(true);

    fetch(`${API_URL}/ai/thought`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.ok ? r.json() : null)
      .then((data: Thought | null) => {
        if (data?.quote) {
          setThoughts((prev) => [data, ...prev]);
          // Silently swap to the AI thought after 1.5s
          setTimeout(() => {
            setDirection(1);
            setIndex(0);
            sessionStorage.setItem("monkThoughtIdx", "0");
          }, 1500);
        }
      })
      .catch(() => {})
      .finally(() => setAiLoading(false));
  }, [session]);

  const next = useCallback(() => {
    if (refreshing) return;
    setRefreshing(true);
    setDirection(1);
    setTimeout(() => {
      const nextIdx = (index + 1) % thoughts.length;
      setIndex(nextIdx);
      sessionStorage.setItem("monkThoughtIdx", String(nextIdx));
      setRefreshing(false);
    }, 180);
  }, [index, refreshing, thoughts.length]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.75 }}
      className="mx-6 mb-5"
    >
      <div
        className="rounded-3xl relative overflow-hidden px-7 py-8 select-none"
        style={{
          background: "linear-gradient(145deg, hsl(235 55% 16%) 0%, hsl(248 50% 22%) 50%, hsl(262 45% 26%) 100%)",
        }}
        onClick={next}
        onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          touchStartX.current = null;
          if (Math.abs(dx) > 40) next();
        }}
      >
        {/* Warm amber glow */}
        <div
          className="absolute -top-8 -right-8 w-48 h-48 pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(42 80% 55% / 0.22), transparent 65%)" }}
        />
        {/* Soft indigo glow */}
        <div
          className="absolute -bottom-10 -left-8 w-44 h-44 pointer-events-none"
          style={{ background: "radial-gradient(circle, hsl(235 55% 55% / 0.18), transparent 65%)" }}
        />

        {/* Label row */}
        <div className="flex items-center justify-between mb-5 relative z-10">
          <div className="flex items-center gap-2">
            <div className="h-px w-5 bg-white/20" />
            <p className="text-[10px] font-medium tracking-widest uppercase text-white/40 font-body">
              Monk Thought
            </p>
          </div>
          <div className="flex items-center gap-2">
            {aiLoading && (
              <motion.div
                animate={{ opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              >
                <Sparkles className="w-3 h-3 text-amber-400/60" />
              </motion.div>
            )}
            <motion.div animate={{ rotate: refreshing ? 360 : 0 }} transition={{ duration: 0.35 }}>
              <RefreshCw className="w-3.5 h-3.5 text-white/25" />
            </motion.div>
          </div>
        </div>

        {/* Gold quote mark */}
        <span
          className="absolute top-10 right-7 font-display text-8xl leading-none select-none pointer-events-none opacity-20"
          style={{ color: "hsl(42 75% 62%)" }}
        >
          "
        </span>

        {/* Quote — animated swap */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${index}-${thought.quote.slice(0, 10)}`}
            initial={{ opacity: 0, y: direction * 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -direction * 10 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="relative z-10"
          >
            <p className="font-display text-[1.65rem] leading-snug text-white">
              {thought.quote}
            </p>
            <div className="flex items-center gap-2 mt-3">
              {thought.ai && (
                <span className="flex items-center gap-1 text-[9px] font-body font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full"
                  style={{ background: "rgba(251,191,36,0.15)", color: "hsl(42 90% 65%)" }}>
                  <Sparkles className="w-2.5 h-2.5" />
                  AI
                </span>
              )}
              <p className="text-[11px] text-white/40 font-body tracking-wide">
                — {thought.author}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Bottom row */}
        <div className="flex items-center justify-between mt-6 relative z-10">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[10px] text-white/35 font-body tracking-widest uppercase mx-3">
            ~{thought.read} read · tap for next
          </span>
          <div className="h-px flex-1 bg-white/10" />
        </div>
      </div>
    </motion.div>
  );
};

export default MonkThought;
