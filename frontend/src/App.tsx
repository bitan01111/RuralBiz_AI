import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AppStateProvider, useAppState } from "@/context/AppStateContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import { AIAssistant } from "@/pages/AIAssistant";
import { BusinessAdvisor } from "@/pages/BusinessAdvisor";
import { Dashboard } from "@/pages/Dashboard";
import { DigitalTwin } from "@/pages/DigitalTwin";
import { Documents } from "@/pages/Documents";
import { FinancialInsights } from "@/pages/FinancialInsights";
import { GovernmentSchemes } from "@/pages/GovernmentSchemes";
import { Landing } from "@/pages/Landing";
import { Login } from "@/pages/Login";
import { Onboarding } from "@/pages/Onboarding";
import { Profile } from "@/pages/Profile";
import { Register } from "@/pages/Register";
import { RiskAssessment } from "@/pages/RiskAssessment";
import { Settings } from "@/pages/Settings";
import { SystemStatusPage } from "@/pages/SystemStatusPage";
import { VoiceAssistant } from "@/pages/VoiceAssistant";
import { platformApi } from "@/services/api";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RequireAuth({ children }: { children: JSX.Element }) {
  const { isAuthenticated, accessToken } = useAppState();
  if (!isAuthenticated || !accessToken) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function SystemRouteView() {
  const readinessQuery = useQuery({
    queryKey: ["readiness"],
    queryFn: platformApi.getReadiness,
  });

  const metaQuery = useQuery({
    queryKey: ["platform-meta"],
    queryFn: platformApi.getPlatformMeta,
  });

  const handleRefresh = () => {
    void readinessQuery.refetch();
    void metaQuery.refetch();
  };

  return (
    <DashboardLayout>
      <SystemStatusPage
        meta={metaQuery.data}
        readiness={readinessQuery.data}
        isLoading={readinessQuery.isLoading || metaQuery.isLoading}
        error={(readinessQuery.error || metaQuery.error) as Error | null}
        onRefresh={handleRefresh}
      />
    </DashboardLayout>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <AppStateProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/onboarding" element={<RequireAuth><Onboarding /></RequireAuth>} />
                  <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
                  <Route path="/business-advisor" element={<RequireAuth><BusinessAdvisor /></RequireAuth>} />
                  <Route path="/financial-insights" element={<RequireAuth><FinancialInsights /></RequireAuth>} />
                  <Route path="/digital-twin" element={<RequireAuth><DigitalTwin /></RequireAuth>} />
                  <Route path="/risk-assessment" element={<RequireAuth><RiskAssessment /></RequireAuth>} />
                  <Route path="/government-schemes" element={<RequireAuth><GovernmentSchemes /></RequireAuth>} />
                  <Route path="/documents" element={<RequireAuth><Documents /></RequireAuth>} />
                  <Route path="/ai-assistant" element={<RequireAuth><AIAssistant /></RequireAuth>} />
                  <Route path="/voice-assistant" element={<RequireAuth><VoiceAssistant /></RequireAuth>} />
                  <Route path="/profile" element={<RequireAuth><Profile /></RequireAuth>} />
                  <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
                  <Route path="/system" element={<SystemRouteView />} />
                </Routes>
              </BrowserRouter>
            </AppStateProvider>
          </ToastProvider>
        </MotionConfig>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
