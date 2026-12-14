import type { DocumentRecord } from "@/data/mockData";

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

export async function createDemoDocumentRecord(
  file: File,
  docType: string,
): Promise<DocumentRecord> {
  const hash = await computeFileSha256Hex(file);
  const now = new Date();
  const dateIso = now.toISOString().slice(0, 10);
  const timeStamp = `${dateIso} ${now.toTimeString().slice(0, 5)}`;

  return {
    id: `DOC-${now.getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`,
    name: file.name,
    docType,
    uploadDate: dateIso,
    status: "Pending",
    fileSizeKb: Math.max(1, Math.round(file.size / 1024)),
    recordHash: hash,
    transactionHash: "Demo mode — awaiting simulated verification",
    network: "Simulated Local Ethereum (Demo)",
    verifiedBy: "Pending human verifier review",
    auditTrail: [
      {
        timestamp: timeStamp,
        event: "Document uploaded locally in browser prototype",
        actor: "Entrepreneur",
      },
      {
        timestamp: timeStamp,
        event: "Local SHA-256 fingerprint computed (no PII uploaded)",
        actor: "Browser Integrity Helper",
      },
    ],
  };
}
