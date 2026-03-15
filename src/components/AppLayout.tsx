import { Outlet, useLocation } from "react-router-dom";
import BottomNav from "./BottomNav";
import NudgeBanner from "./NudgeBanner";
import AppSwitchGuard from "./AppSwitchGuard";
import HabitTimerGuard from "./HabitTimerGuard";

const hideNavRoutes = ["/reflection"];

const AppLayout = () => {
  const location = useLocation();
  const hideNav = hideNavRoutes.includes(location.pathname);

  return (
    <>
      <AppSwitchGuard />
      <HabitTimerGuard />
      <NudgeBanner />
      <Outlet />
      {!hideNav && <BottomNav />}
    </>
  );
};

export default AppLayout;
