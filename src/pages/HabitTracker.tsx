import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Dumbbell, Brain, PenLine, Check } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface Habit {
  id: string;
  name: string;
  goal: string;
  icon: React.ReactNode;
  completed: boolean;
}

const initialHabits: Habit[] = [
  { id: "read", name: "Reading", goal: "10 minutes", icon: <BookOpen className="w-5 h-5" />, completed: false },
  { id: "exercise", name: "Exercise", goal: "20 minutes", icon: <Dumbbell className="w-5 h-5" />, completed: false },
  { id: "meditate", name: "Meditation", goal: "5 minutes", icon: <Brain className="w-5 h-5" />, completed: false },
  { id: "journal", name: "Journaling", goal: "1 entry", icon: <PenLine className="w-5 h-5" />, completed: false },
];

const HabitTracker = () => {
  const [habits, setHabits] = useState(initialHabits);
  const [showPraise, setShowPraise] = useState(false);

  const toggleHabit = (id: string) => {
    setHabits((prev) => {
      const updated = prev.map((h) => (h.id === id ? { ...h, completed: !h.completed } : h));
      const allDone = updated.every((h) => h.completed);
      if (allDone) {
        setTimeout(() => setShowPraise(true), 400);
      } else {
        setShowPraise(false);
      }
      return updated;
    });
  };

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto pb-28">
      <div className="px-6 pt-8 pb-2">
        <h1 className="font-display text-2xl text-foreground">Daily Habits</h1>
        <p className="text-muted-foreground text-sm font-body mt-1">Small steps, strong discipline</p>
      </div>

      <div className="px-5 space-y-4 mt-4">
        {habits.map((habit, i) => (
          <motion.div
            key={habit.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
          >
            <Card
              className={`border-border shadow-card cursor-pointer transition-all duration-300 ${
                habit.completed ? "bg-primary/5 border-primary/20" : "bg-card/80"
              }`}
              onClick={() => toggleHabit(habit.id)}
            >
              <CardContent className="p-5 flex items-center gap-4">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors duration-300 ${
                    habit.completed
                      ? "gradient-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {habit.completed ? <Check className="w-5 h-5" /> : habit.icon}
                </div>
                <div className="flex-1">
                  <p className={`font-body font-medium text-sm ${habit.completed ? "text-primary" : "text-foreground"}`}>
                    {habit.name}
                  </p>
                  <p className="text-xs text-muted-foreground font-body">Goal: {habit.goal}</p>
                </div>
                {habit.completed && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="text-xs text-accent font-body font-medium"
                  >
                    Done ✓
                  </motion.span>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ))}

        {/* Praise message */}
        <AnimatePresence>
          {showPraise && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-center py-6"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring" }}
                className="w-14 h-14 rounded-full bg-accent/20 flex items-center justify-center mx-auto mb-3"
              >
                <span className="text-2xl">✦</span>
              </motion.div>
              <p className="font-display text-lg text-foreground">Nice discipline today.</p>
              <p className="text-muted-foreground text-xs font-body mt-1">Every completed habit builds your identity.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default HabitTracker;
