import { Outlet, useLocation } from "react-router-dom";
import BottomNav from "./BottomNav";

const hideNavRoutes = ["/reflection"];

const AppLayout = () => {
  const location = useLocation();
  const hideNav = hideNavRoutes.includes(location.pathname);

  return (
    <>
      <Outlet />
      {!hideNav && <BottomNav />}
    </>
  );
};

export default AppLayout;
