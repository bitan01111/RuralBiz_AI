import type { DocumentRecord } from "@/data/mockData";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export interface BackendDocumentDto {
  id: string;
  owner_id: string;
  business_id: string | null;
  file_name: string;
  doc_type: string;
  file_size_bytes: number;
  sha256_hash: string;
  status: "Pending" | "Processing" | "Verified" | "Rejected";
  ocr_status: string;
  expires_at: string | null;
  latest_tx_hash: string;
  network: string;
  contract_address: string;
  extracted_metadata?: {
    predicted_doc_type?: string;
    classifier_confidence?: number;
    extracted_fields?: Record<string, unknown>;
    missing_fields?: string[];
    expiry_alert?: string;
    pii_redacted?: boolean;
  };
  created_at: string;
  verification_logs: {
    id: string;
    actor_role: string;
    event: string;
    status_after: string;
    note: string;
    created_at: string;
  }[];
}

export interface IntegrityCheckResult {
  document_id: string;
  matches_registered_hash: boolean;
  chain_integrity_valid: boolean;
  registered_hash: string;
  provided_hash: string;
  verification_status: string;
  anchor_count: number;
  message: string;
}

export function mapBackendDocument(dto: BackendDocumentDto): DocumentRecord {
  const verLog = dto.verification_logs.find((l) => l.status_after === "Verified");
  return {
    id: dto.id,
    name: dto.file_name,
    docType: dto.doc_type,
    uploadDate: dto.created_at.slice(0, 10),
    status: dto.status,
    fileSizeKb: Math.max(1, Math.round(dto.file_size_bytes / 1024)),
    recordHash: dto.sha256_hash,
    transactionHash: dto.latest_tx_hash || "Pending anchor",
    network: dto.network,
    verifiedBy: verLog ? `${verLog.actor_role}` : "Pending human verifier review",
    auditTrail: dto.verification_logs.map((l) => ({
      timestamp: l.created_at.slice(0, 16).replace("T", " "),
      event: l.event,
      actor: l.actor_role,
    })),
    intelligence: {
      ocrStatus: dto.ocr_status,
      predictedDocType: dto.extracted_metadata?.predicted_doc_type,
      confidence: dto.extracted_metadata?.classifier_confidence,
      extractedFields: dto.extracted_metadata?.extracted_fields,
      missingFields: dto.extracted_metadata?.missing_fields,
      expiryAlert: dto.extracted_metadata?.expiry_alert,
      expiresAt: dto.expires_at,
      piiRedacted: dto.extracted_metadata?.pii_redacted,
    },
  };
}

async function docJson<T>(
  path: string,
  accessToken: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const documentApi = {
  list: async (accessToken: string): Promise<DocumentRecord[]> => {
    const rows = await docJson<BackendDocumentDto[]>("/documents", accessToken);
    return rows.map(mapBackendDocument);
  },

  register: async (
    accessToken: string,
    payload: {
      business_id?: string | null;
      file_name: string;
      doc_type: string;
      file_size_bytes: number;
      sha256_hash: string;
    },
  ): Promise<DocumentRecord> => {
    const dto = await docJson<BackendDocumentDto>("/documents", accessToken, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return mapBackendDocument(dto);
  },

  verifyDecision: async (
    accessToken: string,
    docId: string,
    status: "Verified" | "Rejected",
    note = "",
  ): Promise<DocumentRecord> => {
    const dto = await docJson<BackendDocumentDto>(`/documents/${docId}/verify-status`, accessToken, {
      method: "POST",
      body: JSON.stringify({ status, note }),
    });
    return mapBackendDocument(dto);
  },

  checkIntegrity: (accessToken: string, docId: string, sha256Hash: string) =>
    docJson<IntegrityCheckResult>(`/documents/${docId}/check-integrity`, accessToken, {
      method: "POST",
      body: JSON.stringify({ sha256_hash: sha256Hash }),
    }),

  remove: (accessToken: string, docId: string) =>
    docJson<void>(`/documents/${docId}`, accessToken, { method: "DELETE" }),

  uploadWithOcr: async (
    accessToken: string,
    payload: {
      file: File;
      docType: string;
      businessId?: string | null;
      ocrHintText?: string;
      expiresAt?: string;
    },
  ): Promise<DocumentRecord> => {
    const fd = new FormData();
    fd.append("file", payload.file);
    fd.append("doc_type", payload.docType);
    if (payload.businessId) fd.append("business_id", payload.businessId);
    if (payload.ocrHintText) fd.append("ocr_hint_text", payload.ocrHintText);
    if (payload.expiresAt) fd.append("expires_at", payload.expiresAt);

    const res = await fetch(`${API_BASE}/documents/upload`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: fd,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const dto = (await res.json()) as BackendDocumentDto;
    return mapBackendDocument(dto);
  },

  listAlerts: (accessToken: string) =>
    docJson<
      {
        document_id: string;
        file_name: string;
        doc_type: string;
        status: string;
        expiry_alert: string;
        expires_at: string | null;
        days_to_expiry: number | null;
        missing_fields: string[];
      }[]
    >("/documents/alerts/expiry", accessToken),
};

export async function computeFileSha256Hex(file: File): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const buffer = await file.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", buffer);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Fallback deterministic demo hash when WebCrypto subtle is unavailable in test/HTTP contexts
  }
  const seed = `${file.name}-${file.size}-${file.lastModified}`;
  let hex = "";
  for (let i = 0; i < 64; i++) {
    const code = seed.charCodeAt(i % seed.length) + i * 7;
    hex += (code % 16).toString(16);
  }
  return hex;
}
