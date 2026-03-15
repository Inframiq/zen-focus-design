import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth-context";
import { useHomeStats } from "@/hooks/use-home-stats";
import { useFocusLock } from "@/hooks/use-focus-lock";
import GreetingHeader from "@/components/GreetingHeader";
import ProgressIndicators from "@/components/ProgressIndicators";
import FocusMissionCard from "@/components/FocusMissionCard";
import AttentionLadder from "@/components/AttentionLadder";
import MonkThought from "@/components/MonkThought";
import DisciplineTracker from "@/components/DisciplineTracker";
import QuickFocusFAB from "@/components/QuickFocusFAB";
import FocusLockBanner from "@/components/FocusLockBanner";
import SocialMediaGuard from "@/components/SocialMediaGuard";
import DistractionLogger from "@/components/DistractionLogger";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8001";

const Index = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { session } = useAuth();
  const { stats, refetch } = useHomeStats();
  const { lock, fetchLock, validateUnlock, unlockEarly } = useFocusLock();

  // Refetch stats every time we land on home (e.g. returning from a completed session)
  useEffect(() => { refetch(); }, [location.key]);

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
      {lock && (
        <FocusLockBanner
          lock={lock}
          onUnlocked={fetchLock}
          validateUnlock={validateUnlock}
          unlockEarly={unlockEarly}
        />
      )}
      <ProgressIndicators stats={stats} />
      <FocusMissionCard tasks={stats.ladderTasks} tasksDoneToday={stats.tasksDoneToday} ladderCompleteToday={stats.ladderCompleteToday} />
      <AttentionLadder tasks={stats.ladderTasks} tasksDoneToday={stats.tasksDoneToday} streak={stats.streak} />
      <MonkThought />
      <SocialMediaGuard />
      <DistractionLogger />
      <DisciplineTracker stats={stats} />
      <QuickFocusFAB />
    </div>
  );
};

export default Index;
