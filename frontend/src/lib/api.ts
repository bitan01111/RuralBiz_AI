import type { HealthResponse, PlatformMetaResponse, ReadinessResponse } from "@/types/platform";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "API_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code = `HTTP_${response.status}`;
    try {
      const payload = await response.json();
      if (payload?.error?.message) {
        message = payload.error.message;
        code = payload.error.code ?? code;
      }
    } catch {
      // keep fallback message
    }
    throw new ApiError(message, response.status, code);
  }

  return response.json() as Promise<T>;
}

export const platformApi = {
  getHealth: () => apiFetch<HealthResponse>("/health"),
  getReadiness: () => apiFetch<ReadinessResponse>("/health/ready"),
  getPlatformMeta: () => apiFetch<PlatformMetaResponse>("/meta/platform"),
};
