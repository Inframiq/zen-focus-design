import GreetingHeader from "@/components/GreetingHeader";
import ProgressIndicators from "@/components/ProgressIndicators";
import FocusMissionCard from "@/components/FocusMissionCard";
import AttentionLadder from "@/components/AttentionLadder";
import MonkThought from "@/components/MonkThought";
import DisciplineTracker from "@/components/DisciplineTracker";
import QuickFocusFAB from "@/components/QuickFocusFAB";

const Index = () => {
  return (
    <div className="min-h-screen gradient-surface max-w-md mx-auto relative pb-28">
      <GreetingHeader />
      <ProgressIndicators />
      <FocusMissionCard />
      <AttentionLadder />
      <MonkThought />
      <DisciplineTracker />
      <QuickFocusFAB />
    </div>
  );
};

export default Index;
