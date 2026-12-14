import * as React from "react";
import {
  DEMO_BUSINESS_SUMMARY,
  DEMO_DOCUMENTS,
  type DocumentRecord,
} from "@/data/mockData";

export type UserRole = "Entrepreneur" | "Advisor" | "Admin";
export type SupportedLanguage = "English" | "Hindi" | "Bengali" | "Assamese" | "Odia";

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  state: string;
  district: string;
  preferredLanguage: SupportedLanguage;
  businessName: string;
  businessCategory: string;
  businessType: string;
  businessLocation: string;
  yearsOfOperation: string;
  initialInvestment: number;
  monthlyRevenue: number;
  monthlyExpenses: number;
  employees: number;
  goals: string[];
}

export interface AppSettings {
  language: SupportedLanguage;
  emailAlerts: boolean;
  schemeAlerts: boolean;
  expiryAlerts: boolean;
  compactTables: boolean;
  analyticsConsent: boolean;
}

interface AppStateContextValue {
  isAuthenticated: boolean;
  authMode: "api" | "demo";
  accessToken: string | null;
  refreshToken: string | null;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  user: UserProfile;
  settings: AppSettings;
  documents: DocumentRecord[];
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  loginWithTokens: (params: {
    accessToken: string;
    refreshToken: string;
    email: string;
    fullName: string;
    phone: string;
    state: string;
    district: string;
    preferredLanguage: SupportedLanguage;
    role?: string;
  }) => void;
  loginDemo: (email: string) => void;
  registerDemo: (payload: Partial<UserProfile>) => void;
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  addDocument: (doc: DocumentRecord) => void;
  updateDocumentStatus: (id: string, status: DocumentRecord["status"]) => void;
  removeDocument: (id: string) => void;
}

const STORAGE_KEY = "ruralbiz_ai_frontend_state_v1";

const DEFAULT_USER: UserProfile = {
  fullName: DEMO_BUSINESS_SUMMARY.ownerName,
  email: "kavita.devi@ruralbiz-demo.in",
  phone: "+91 98XXX X4210",
  state: "Uttar Pradesh",
  district: "Barabanki",
  preferredLanguage: "Hindi",
  businessName: DEMO_BUSINESS_SUMMARY.businessName,
  businessCategory: DEMO_BUSINESS_SUMMARY.category,
  businessType: "Sole Proprietorship",
  businessLocation: DEMO_BUSINESS_SUMMARY.location,
  yearsOfOperation: "3–5 years",
  initialInvestment: 250000,
  monthlyRevenue: DEMO_BUSINESS_SUMMARY.monthlyRevenue,
  monthlyExpenses: DEMO_BUSINESS_SUMMARY.monthlyExpenses,
  employees: 3,
  goals: ["Increase revenue", "Apply for government schemes", "Improve financial management"],
};

const DEFAULT_SETTINGS: AppSettings = {
  language: "English",
  emailAlerts: true,
  schemeAlerts: true,
  expiryAlerts: true,
  compactTables: false,
  analyticsConsent: true,
};

const AppStateContext = React.createContext<AppStateContextValue | undefined>(undefined);

function loadPersistedState(): {
  isAuthenticated: boolean;
  authMode: "api" | "demo";
  accessToken: string | null;
  refreshToken: string | null;
  activeRole: UserRole;
  user: UserProfile;
  settings: AppSettings;
  documents: DocumentRecord[];
} {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        isAuthenticated: false,
        authMode: "demo",
        accessToken: null,
        refreshToken: null,
        activeRole: "Entrepreneur",
        user: DEFAULT_USER,
        settings: DEFAULT_SETTINGS,
        documents: DEMO_DOCUMENTS,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      isAuthenticated: Boolean(parsed.isAuthenticated),
      authMode: parsed.authMode === "api" ? "api" : "demo",
      accessToken: parsed.accessToken ?? null,
      refreshToken: parsed.refreshToken ?? null,
      activeRole: parsed.activeRole ?? "Entrepreneur",
      user: { ...DEFAULT_USER, ...(parsed.user ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      documents: Array.isArray(parsed.documents) ? parsed.documents : DEMO_DOCUMENTS,
    };
  } catch {
    return {
      isAuthenticated: false,
      authMode: "demo",
      accessToken: null,
      refreshToken: null,
      activeRole: "Entrepreneur",
      user: DEFAULT_USER,
      settings: DEFAULT_SETTINGS,
      documents: DEMO_DOCUMENTS,
    };
  }
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const initial = React.useMemo(() => loadPersistedState(), []);
  const [isAuthenticated, setIsAuthenticated] = React.useState(initial.isAuthenticated);
  const [authMode, setAuthMode] = React.useState<"api" | "demo">(initial.authMode);
  const [accessToken, setAccessToken] = React.useState<string | null>(initial.accessToken);
  const [refreshToken, setRefreshToken] = React.useState<string | null>(initial.refreshToken);
  const [activeRole, setActiveRole] = React.useState<UserRole>(initial.activeRole);
  const [user, setUser] = React.useState<UserProfile>(initial.user);
  const [settings, setSettings] = React.useState<AppSettings>(initial.settings);
  const [documents, setDocuments] = React.useState<DocumentRecord[]>(initial.documents);
  const [globalSearch, setGlobalSearch] = React.useState("");

  React.useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          isAuthenticated,
          authMode,
          accessToken,
          refreshToken,
          activeRole,
          user,
          settings,
          documents,
        }),
      );
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, [isAuthenticated, authMode, accessToken, refreshToken, activeRole, user, settings, documents]);

  const loginWithTokens = React.useCallback(
    (params: {
      accessToken: string;
      refreshToken: string;
      email: string;
      fullName: string;
      phone: string;
      state: string;
      district: string;
      preferredLanguage: SupportedLanguage;
      role?: string;
    }) => {
      setAccessToken(params.accessToken);
      setRefreshToken(params.refreshToken);
      setAuthMode("api");
      setUser((prev) => ({
        ...prev,
        email: params.email,
        fullName: params.fullName,
        phone: params.phone || prev.phone,
        state: params.state || prev.state,
        district: params.district || prev.district,
        preferredLanguage: params.preferredLanguage || prev.preferredLanguage,
      }));
      if (params.role === "Advisor") setActiveRole("Advisor");
      else if (params.role === "Super Admin") setActiveRole("Admin");
      else setActiveRole("Entrepreneur");
      setIsAuthenticated(true);
    },
    [],
  );

  const loginDemo = React.useCallback((email: string) => {
    setAuthMode("demo");
    setAccessToken(null);
    setRefreshToken(null);
    setUser((prev) => ({ ...prev, email: email || prev.email }));
    setIsAuthenticated(true);
  }, []);

  const registerDemo = React.useCallback((payload: Partial<UserProfile>) => {
    setAuthMode("demo");
    setAccessToken(null);
    setRefreshToken(null);
    setUser((prev) => ({
      ...prev,
      ...payload,
      businessLocation:
        payload.district && payload.state
          ? `${payload.district} District, ${payload.state}`
          : prev.businessLocation,
    }));
    setIsAuthenticated(true);
  }, []);

  const logout = React.useCallback(() => {
    setIsAuthenticated(false);
    setAuthMode("demo");
    setAccessToken(null);
    setRefreshToken(null);
  }, []);

  const updateProfile = React.useCallback((updates: Partial<UserProfile>) => {
    setUser((prev) => ({ ...prev, ...updates }));
  }, []);

  const updateSettings = React.useCallback((updates: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...updates }));
  }, []);

  const addDocument = React.useCallback((doc: DocumentRecord) => {
    setDocuments((prev) => [doc, ...prev]);
  }, []);

  const updateDocumentStatus = React.useCallback(
    (id: string, status: DocumentRecord["status"]) => {
      const now = new Date().toISOString().slice(0, 16).replace("T", " ");
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === id
            ? {
                ...doc,
                status,
                transactionHash:
                  status === "Verified"
                    ? `0xdemo${doc.recordHash.slice(0, 56)}`
                    : doc.transactionHash,
                verifiedBy:
                  status === "Verified"
                    ? "Simulated Verifier Review (Demo)"
                    : doc.verifiedBy,
                auditTrail: [
                  ...doc.auditTrail,
                  {
                    timestamp: now,
                    event: `Status updated to ${status} (Demo workflow)`,
                    actor: "Verifier / Demo Flow",
                  },
                ],
              }
            : doc,
        ),
      );
    },
    [],
  );

  const removeDocument = React.useCallback((id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }, []);

  return (
    <AppStateContext.Provider
      value={{
        isAuthenticated,
        authMode,
        accessToken,
        refreshToken,
        activeRole,
        setActiveRole,
        user,
        settings,
        documents,
        globalSearch,
        setGlobalSearch,
        loginWithTokens,
        loginDemo,
        registerDemo,
        logout,
        updateProfile,
        updateSettings,
        addDocument,
        updateDocumentStatus,
        removeDocument,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppStateContextValue {
  const ctx = React.useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return ctx;
}
