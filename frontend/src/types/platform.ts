export interface HealthResponse {
  status: string;
  app_name: string;
  version: string;
  environment: string;
  timestamp_utc: string;
}

export interface DependencyStatus {
  healthy: boolean;
  detail: string;
}

export interface ReadinessResponse {
  status: string;
  database: DependencyStatus;
  redis: DependencyStatus;
  timestamp_utc: string;
}

export interface PhaseModuleStatus {
  phase: number;
  name: string;
  status: "active" | "planned" | "completed" | string;
}

export interface SystemMetadataItem {
  key: string;
  value: string;
  description: string;
  updated_at: string;
}

export interface PlatformMetaResponse {
  app_name: string;
  version: string;
  environment: string;
  current_phase: number;
  supported_languages: string[];
  roles: string[];
  modules: PhaseModuleStatus[];
  database_metadata: SystemMetadataItem[];
  security_controls: Record<string, string | null>;
}
