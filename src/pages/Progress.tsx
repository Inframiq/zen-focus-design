import { motion } from "framer-motion";
import { Flame, TrendingUp, Clock, Award } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const attentionData = [
  { week: "W1", score: 45 },
  { week: "W2", score: 60 },
  { week: "W3", score: 72 },
  { week: "W4", score: 68 },
  { week: "W5", score: 80 },
  { week: "W6", score: 85 },
];

const ladderLevels = [
  { level: 1, label: "30s reading", done: true },
  { level: 2, label: "1 min reading", done: true },
  { level: 3, label: "2 min reading", done: true },
  { level: 4, label: "5 min focus", done: true },
  { level: 5, label: "10 min focus", done: false },
  { level: 6, label: "20 min focus", done: false },
];

const fadeUp = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
};

const Progress = () => {
  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto pb-28">
      <div className="px-6 pt-8 pb-2">
        <h1 className="font-display text-2xl text-foreground">Your Progress</h1>
        <p className="text-muted-foreground text-sm font-body mt-1">Long-term discipline growth</p>
      </div>

      <div className="px-5 space-y-5 mt-4">
        {/* Attention Score History */}
        <motion.div {...fadeUp} transition={{ delay: 0.1 }}>
          <Card className="border-border bg-card/80 shadow-card overflow-hidden">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-primary" />
                <h3 className="font-display text-base text-foreground">Attention Score</h3>
              </div>
              <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={attentionData}>
                    <defs>
                      <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(235 55% 28%)" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(235 55% 28%)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(35 20% 88%)" />
                    <XAxis dataKey="week" tick={{ fontSize: 11, fill: "hsl(235 15% 45%)" }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "hsl(235 15% 45%)" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(40 25% 95%)",
                        border: "1px solid hsl(35 20% 88%)",
                        borderRadius: "0.75rem",
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="hsl(235 55% 28%)"
                      strokeWidth={2}
                      fill="url(#scoreGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Focus Sessions & Streak row */}
        <motion.div {...fadeUp} transition={{ delay: 0.2 }} className="grid grid-cols-2 gap-4">
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5 text-center">
              <Clock className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-xs text-muted-foreground font-body">Focus This Week</p>
              <p className="font-display text-2xl text-foreground mt-1">2h 40m</p>
            </CardContent>
          </Card>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5 text-center">
              <Flame className="w-5 h-5 text-accent mx-auto mb-2" />
              <p className="text-xs text-muted-foreground font-body">Focus Streak</p>
              <p className="font-display text-2xl text-foreground mt-1">12 days</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Attention Ladder */}
        <motion.div {...fadeUp} transition={{ delay: 0.3 }}>
          <Card className="border-border bg-card/80 shadow-card">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <Award className="w-4 h-4 text-accent" />
                <h3 className="font-display text-base text-foreground">Attention Ladder</h3>
              </div>
              <div className="space-y-3">
                {ladderLevels.map((lvl) => (
                  <div key={lvl.level} className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-body font-semibold ${
                        lvl.done
                          ? "gradient-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {lvl.level}
                    </div>
                    <span
                      className={`text-sm font-body ${
                        lvl.done ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {lvl.label}
                    </span>
                    {lvl.done && (
                      <span className="ml-auto text-accent text-xs">✓</span>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default Progress;
