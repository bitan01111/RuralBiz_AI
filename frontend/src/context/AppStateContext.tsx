import * as React from "react";
import type { DocumentRecord } from "@/data/mockData";
import { ApiError } from "@/lib/api";
import { authApi, type BackendBusiness, type BackendUserProfile } from "@/services/authService";
import { documentApi } from "@/services/documentService";

export type UserRole = "Entrepreneur" | "Advisor" | "Admin";
export type SupportedLanguage = "English" | "Hindi" | "Bengali" | "Assamese" | "Odia";

export interface UserProfile {
  businessId: string | null;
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
  authMode: "api";
  accessToken: string | null;
  refreshToken: string | null;
  activeRole: UserRole;
  user: UserProfile;
  settings: AppSettings;
  documents: DocumentRecord[];
  syncingWorkspace: boolean;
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
    business?: BackendBusiness | null;
  }) => void;
  refreshWorkspace: (tokenOverride?: string) => Promise<void>;
  logout: () => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  addDocument: (doc: DocumentRecord) => void;
  updateDocumentStatus: (id: string, status: DocumentRecord["status"]) => void;
  removeDocument: (id: string) => void;
}

const STORAGE_KEY = "ruralbiz_ai_frontend_state_v2";

const EMPTY_USER: UserProfile = {
  businessId: null,
  fullName: "",
  email: "",
  phone: "",
  state: "Uttar Pradesh",
  district: "",
  preferredLanguage: "English",
  businessName: "",
  businessCategory: "",
  businessType: "Sole Proprietorship",
  businessLocation: "",
  yearsOfOperation: "1-3 years",
  initialInvestment: 0,
  monthlyRevenue: 0,
  monthlyExpenses: 0,
  employees: 1,
  goals: [],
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

function mapRole(role?: string): UserRole {
  if (role === "Advisor") return "Advisor";
  if (role === "Super Admin" || role === "Document Verifier" || role === "Admin") return "Admin";
  return "Entrepreneur";
}

function mergeBackendProfile(
  prev: UserProfile,
  backendUser?: BackendUserProfile | null,
  business?: BackendBusiness | null,
): UserProfile {
  if (!backendUser) return prev;
  return {
    ...prev,
    fullName: backendUser.full_name,
    email: backendUser.email,
    phone: backendUser.phone || prev.phone,
    state: backendUser.state || prev.state,
    district: backendUser.district || prev.district,
    preferredLanguage:
      (backendUser.preferred_language as SupportedLanguage) || prev.preferredLanguage,
    ...(business
      ? {
          businessId: business.id,
          businessName: business.name,
          businessCategory: business.category,
          businessType: business.business_type,
          businessLocation: business.location,
          yearsOfOperation: business.years_of_operation,
          initialInvestment: business.initial_investment,
          monthlyRevenue: business.monthly_revenue,
          monthlyExpenses: business.monthly_expenses,
          employees: business.employees,
          goals: business.goals ?? [],
        }
      : {}),
  };
}

function loadPersistedState(): {
  isAuthenticated: boolean;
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
        accessToken: null,
        refreshToken: null,
        activeRole: "Entrepreneur",
        user: EMPTY_USER,
        settings: DEFAULT_SETTINGS,
        documents: [],
      };
    }
    const parsed = JSON.parse(raw);
    const hasToken = Boolean(parsed.isAuthenticated && parsed.accessToken);
    return {
      isAuthenticated: hasToken,
      accessToken: hasToken ? parsed.accessToken : null,
      refreshToken: hasToken ? parsed.refreshToken ?? null : null,
      activeRole: parsed.activeRole ?? "Entrepreneur",
      user: hasToken ? { ...EMPTY_USER, ...(parsed.user ?? {}) } : EMPTY_USER,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      documents: hasToken && Array.isArray(parsed.documents) ? parsed.documents : [],
    };
  } catch {
    return {
      isAuthenticated: false,
      accessToken: null,
      refreshToken: null,
      activeRole: "Entrepreneur",
      user: EMPTY_USER,
      settings: DEFAULT_SETTINGS,
      documents: [],
    };
  }
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const initial = React.useMemo(() => loadPersistedState(), []);
  const [isAuthenticated, setIsAuthenticated] = React.useState(initial.isAuthenticated);
  const [accessToken, setAccessToken] = React.useState<string | null>(initial.accessToken);
  const [refreshToken, setRefreshToken] = React.useState<string | null>(initial.refreshToken);
  const [activeRole, setActiveRole] = React.useState<UserRole>(initial.activeRole);
  const [user, setUser] = React.useState<UserProfile>(initial.user);
  const [settings, setSettings] = React.useState<AppSettings>(initial.settings);
  const [documents, setDocuments] = React.useState<DocumentRecord[]>(initial.documents);
  const [syncingWorkspace, setSyncingWorkspace] = React.useState(false);
  const [globalSearch, setGlobalSearch] = React.useState("");

  React.useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          isAuthenticated,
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
  }, [isAuthenticated, accessToken, refreshToken, activeRole, user, settings, documents]);

  const logout = React.useCallback(() => {
    setIsAuthenticated(false);
    setAccessToken(null);
    setRefreshToken(null);
    setActiveRole("Entrepreneur");
    setUser(EMPTY_USER);
    setDocuments([]);
  }, []);

  const refreshWorkspace = React.useCallback(
    async (tokenOverride?: string) => {
      const token = tokenOverride ?? accessToken;
      if (!token) return;
      setSyncingWorkspace(true);
      try {
        const [meRes, businesses] = await Promise.all([
          authApi.getMe(token),
          authApi.listBusinesses(token),
        ]);
        const bizList = Array.isArray(businesses) ? businesses : [];
        const primary = bizList.find((b) => b.is_primary) ?? bizList[0] ?? null;
        if (meRes?.user) {
          setUser((prev) => mergeBackendProfile(prev, meRes.user, primary));
          setActiveRole(mapRole(meRes.user.role));
        }
        try {
          const docs = await documentApi.list(token);
          if (Array.isArray(docs)) setDocuments(docs);
        } catch {
          // Documents may stay empty if user has none or lacks verifier scope
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401 && refreshToken && !tokenOverride) {
          try {
            const refreshed = await authApi.refresh(refreshToken);
            setAccessToken(refreshed.access_token);
            setRefreshToken(refreshed.refresh_token);
            const businesses = await authApi.listBusinesses(refreshed.access_token);
            const primary = businesses.find((b) => b.is_primary) ?? businesses[0] ?? null;
            setUser((prev) => mergeBackendProfile(prev, refreshed.user, primary));
            setActiveRole(mapRole(refreshed.user.role));
          } catch {
            logout();
          }
        }
      } finally {
        setSyncingWorkspace(false);
      }
    },
    [accessToken, refreshToken, logout],
  );

  React.useEffect(() => {
    if (isAuthenticated && accessToken) {
      void refreshWorkspace(accessToken);
    }
    // Hydrate once on session startup or token login
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, isAuthenticated]);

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
      business?: BackendBusiness | null;
    }) => {
      setAccessToken(params.accessToken);
      setRefreshToken(params.refreshToken);
      setUser({
        ...EMPTY_USER,
        email: params.email,
        fullName: params.fullName,
        phone: params.phone || "",
        state: params.state || "",
        district: params.district || "",
        preferredLanguage: params.preferredLanguage || "English",
        ...(params.business
          ? {
              businessId: params.business.id,
              businessName: params.business.name,
              businessCategory: params.business.category,
              businessType: params.business.business_type,
              businessLocation: params.business.location,
              yearsOfOperation: params.business.years_of_operation,
              initialInvestment: params.business.initial_investment,
              monthlyRevenue: params.business.monthly_revenue,
              monthlyExpenses: params.business.monthly_expenses,
              employees: params.business.employees,
              goals: params.business.goals ?? [],
            }
          : {}),
      });
      setActiveRole(mapRole(params.role));
      setIsAuthenticated(true);
    },
    [],
  );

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
                auditTrail: [
                  ...doc.auditTrail,
                  {
                    timestamp: now,
                    event: `Status updated to ${status}`,
                    actor: "Verifier",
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
        authMode: "api",
        accessToken,
        refreshToken,
        activeRole,
        user,
        settings,
        documents,
        syncingWorkspace,
        globalSearch,
        setGlobalSearch,
        loginWithTokens,
        refreshWorkspace,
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
