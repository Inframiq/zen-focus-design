import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth-context";
import { ScreenTimeProvider } from "@/lib/screen-time-context";
import { DisciplineProvider } from "@/lib/discipline-context";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import AppLayout from "@/components/AppLayout";
import Index from "./pages/Index.tsx";
import FocusSession from "./pages/FocusSession.tsx";
import AiMonkCoach from "./pages/AiMonkCoach.tsx";
import Progress from "./pages/Progress.tsx";
import HabitTracker from "./pages/HabitTracker.tsx";
import DailyReflection from "./pages/DailyReflection.tsx";
import Profile from "./pages/Profile.tsx";
import AccountDetails from "./pages/AccountDetails.tsx";
import FocusLockPage from "./pages/FocusLock.tsx";
import Auth from "./pages/Auth.tsx";
import Onboarding from "./pages/Onboarding.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <DisciplineProvider>
      <ScreenTimeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Index />} />
              <Route path="/focus" element={<FocusSession />} />
              <Route path="/coach" element={<AiMonkCoach />} />
              <Route path="/progress" element={<Progress />} />
              <Route path="/habits" element={<HabitTracker />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/lock" element={<FocusLockPage />} />
            </Route>
            <Route
              path="/reflection"
              element={
                <ProtectedRoute>
                  <DailyReflection />
                </ProtectedRoute>
              }
            />
            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <AccountDetails />
                </ProtectedRoute>
              }
            />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
      </ScreenTimeProvider>
      </DisciplineProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
