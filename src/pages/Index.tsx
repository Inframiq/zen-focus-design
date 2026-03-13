import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { useHomeStats } from "@/hooks/use-home-stats";
import GreetingHeader from "@/components/GreetingHeader";
import ProgressIndicators from "@/components/ProgressIndicators";
import FocusMissionCard from "@/components/FocusMissionCard";
import AttentionLadder from "@/components/AttentionLadder";
import MonkThought from "@/components/MonkThought";
import DisciplineTracker from "@/components/DisciplineTracker";
import QuickFocusFAB from "@/components/QuickFocusFAB";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

const Index = () => {
  const navigate = useNavigate();
  const { session } = useAuth();
  const { stats } = useHomeStats();

  useEffect(() => {
    const token = session?.access_token;
    if (!token) return;
    fetch(`${API_URL}/users/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => { if (data && !data.onboarding_complete) navigate("/onboarding"); })
      .catch(() => {});
  }, [session]);

  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto relative pb-28">
      <GreetingHeader />
      <ProgressIndicators stats={stats} />
      <FocusMissionCard currentLevel={stats.currentLevel} />
      <AttentionLadder currentLevel={stats.currentLevel} />
      <MonkThought />
      <DisciplineTracker stats={stats} />
      <QuickFocusFAB />
    </div>
  );
};

export default Index;
