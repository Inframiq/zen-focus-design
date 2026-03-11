import { motion } from "framer-motion";
import { Brain, CheckCircle2, ShieldAlert } from "lucide-react";

const items = [
  { icon: Brain, label: "Focus Sessions", count: "3/4", completed: false },
  { icon: CheckCircle2, label: "Habits Done", count: "5/5", completed: true },
  { icon: ShieldAlert, label: "Distractions", count: "2", completed: false },
];

const DisciplineTracker = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 1.0 }}
      className="mx-6 mt-6 mb-28 rounded-3xl bg-card p-6 shadow-card"
    >
      <p className="text-xs font-medium tracking-widest uppercase text-muted-foreground mb-4">
        Daily Discipline
      </p>
      <div className="flex justify-between">
        {items.map((item, i) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 1.1 + i * 0.1 }}
              className="flex flex-col items-center gap-2"
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors ${
                  item.completed
                    ? "bg-accent/20"
                    : "bg-muted"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    item.completed ? "text-accent" : "text-muted-foreground"
                  }`}
                />
              </div>
              <span className="text-xs font-semibold text-foreground">{item.count}</span>
              <span className="text-[10px] text-muted-foreground text-center leading-tight">
                {item.label}
              </span>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
};

export default DisciplineTracker;
