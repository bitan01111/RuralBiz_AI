import { ApiError, platformApi } from "@/lib/api";

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? "/api/v1",
  mode: "prototype-hybrid",
};

export { ApiError, platformApi };
