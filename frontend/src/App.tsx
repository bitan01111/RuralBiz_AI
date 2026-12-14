import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AppStateProvider } from "@/context/AppStateContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import { AIAssistant } from "@/pages/AIAssistant";
import { BusinessAdvisor } from "@/pages/BusinessAdvisor";
import { Dashboard } from "@/pages/Dashboard";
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
                  <Route path="/onboarding" element={<Onboarding />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/business-advisor" element={<BusinessAdvisor />} />
                  <Route path="/financial-insights" element={<FinancialInsights />} />
                  <Route path="/risk-assessment" element={<RiskAssessment />} />
                  <Route path="/government-schemes" element={<GovernmentSchemes />} />
                  <Route path="/documents" element={<Documents />} />
                  <Route path="/ai-assistant" element={<AIAssistant />} />
                  <Route path="/voice-assistant" element={<VoiceAssistant />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/settings" element={<Settings />} />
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
