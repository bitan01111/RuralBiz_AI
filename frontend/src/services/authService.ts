import { ApiError } from "@/lib/api";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export interface BackendUserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  state: string;
  district: string;
  preferred_language: string;
  role: string;
  is_active: boolean;
  onboarding_completed: boolean;
  created_at: string;
}

export interface TokenPairResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: BackendUserProfile;
}

export interface BackendBusiness {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  business_type: string;
  location: string;
  state: string;
  district: string;
  years_of_operation: string;
  initial_investment: number;
  monthly_revenue: number;
  monthly_expenses: number;
  employees: number;
  goals: string[];
  is_primary: boolean;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  accessToken?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code = `HTTP_${response.status}`;
    try {
      const payload = await response.json();
      if (payload?.error?.message) {
        message = payload.error.message;
        code = payload.error.code ?? code;
        if (Array.isArray(payload.error.details) && payload.error.details.length > 0) {
          const fieldMsgs = payload.error.details
            .slice(0, 3)
            .map((d: { loc?: unknown[]; msg?: string }) => {
              const field = Array.isArray(d.loc) ? String(d.loc[d.loc.length - 1] ?? "field") : "field";
              return `${field}: ${d.msg ?? "invalid"}`;
            })
            .join("; ");
          if (fieldMsgs) message = `${message} (${fieldMsgs})`;
        }
      }
    } catch {
      // keep fallback error
    }
    throw new ApiError(message, response.status, code);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export const authApi = {
  register: (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    state: string;
    district: string;
    preferred_language?: string;
  }) =>
    requestJson<TokenPairResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    requestJson<TokenPairResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  refresh: (refreshToken: string) =>
    requestJson<TokenPairResponse>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),

  logout: (accessToken: string, refreshToken?: string | null) =>
    requestJson<{ message: string }>(
      "/auth/logout",
      {
        method: "POST",
        body: JSON.stringify({ refresh_token: refreshToken ?? null }),
      },
      accessToken,
    ),

  updateMe: (
    accessToken: string,
    payload: {
      full_name?: string;
      phone?: string;
      state?: string;
      district?: string;
      preferred_language?: string;
    },
  ) =>
    requestJson<BackendUserProfile>(
      "/auth/me",
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
      accessToken,
    ),

  completeOnboarding: (
    accessToken: string,
    payload: {
      full_name: string;
      phone: string;
      state: string;
      district: string;
      preferred_language: string;
      business_name: string;
      business_category: string;
      business_type: string;
      business_location: string;
      years_of_operation: string;
      initial_investment: number;
      monthly_revenue: number;
      monthly_expenses: number;
      employees: number;
      goals: string[];
    },
  ) =>
    requestJson<{ user: BackendUserProfile; business: BackendBusiness }>(
      "/onboarding",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      accessToken,
    ),

  listBusinesses: (accessToken: string) =>
    requestJson<BackendBusiness[]>("/businesses", { method: "GET" }, accessToken),

  getMe: (accessToken: string) =>
    requestJson<{ user: BackendUserProfile }>("/auth/me", { method: "GET" }, accessToken),

  recordConsent: (accessToken: string, payload: { consent_type: string; granted: boolean }) =>
    requestJson<{ id: string; consent_type: string; granted: boolean }>(
      "/auth/consents",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      accessToken,
    ),

  updateBusiness: (
    accessToken: string,
    businessId: string,
    payload: {
      name?: string;
      category?: string;
      business_type?: string;
      location?: string;
      state?: string;
      district?: string;
      years_of_operation?: string;
      initial_investment?: number;
      monthly_revenue?: number;
      monthly_expenses?: number;
      employees?: number;
      goals?: string[];
    },
  ) =>
    requestJson<BackendBusiness>(
      `/businesses/${businessId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
      accessToken,
    ),
};
