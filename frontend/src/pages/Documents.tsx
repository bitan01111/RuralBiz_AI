import * as React from "react";
import { CheckCircle2, FileText, ShieldAlert, ShieldCheck, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import type { DocumentRecord } from "@/data/mockData";
import {
  computeFileSha256Hex,
  documentApi,
  type IntegrityCheckResult,
} from "@/services/documentService";
import { resolveActiveBusinessId } from "@/services/financeMlService";

const DOC_TYPES = [
  "Business Registration Certificate",
  "PAN-Related Business Documentation",
  "Aadhaar-Related Business Documentation (Masked Only)",
  "Bank Statements",
  "Income Records",
  "FSSAI / Trade License",
  "Other Supporting Document",
];

const WORKFLOW_STEPS = [
  "Upload Document",
  "Validation",
  "OCR & Classification",
  "Blockchain Record",
  "Verified Status",
];

export function Documents() {
  const { user, documents, accessToken, refreshWorkspace } = useAppState();
  const { showToast } = useToast();

  const [docType, setDocType] = React.useState(DOC_TYPES[0]);
  const [stagedFile, setStagedFile] = React.useState<File | null>(null);
  const [apiDocs, setApiDocs] = React.useState<DocumentRecord[]>(documents);
  const [businessId, setBusinessId] = React.useState<string | null>(user.businessId);
  const activeDocs = apiDocs;
  const [selectedDoc, setSelectedDoc] = React.useState<DocumentRecord | undefined>(activeDocs[0]);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const [integrityInput, setIntegrityInput] = React.useState("");
  const [integrityResult, setIntegrityResult] = React.useState<IntegrityCheckResult | null>(null);
  const [docAlerts, setDocAlerts] = React.useState<
    { document_id: string; file_name: string; expiry_alert: string; missing_fields: string[] }[]
  >([]);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!accessToken) return;
    let active = true;
    const bizPromise = user.businessId
      ? Promise.resolve(user.businessId)
      : resolveActiveBusinessId(accessToken);

    Promise.all([bizPromise, documentApi.list(accessToken), documentApi.listAlerts(accessToken)])
      .then(([bizId, docs, alerts]) => {
        if (!active) return;
        if (bizId) setBusinessId(bizId);
        setApiDocs(docs);
        setDocAlerts(alerts);
        setSelectedDoc(docs[0]);
      })
      .catch(() => {
        showToast({ title: "Unable to load documents from PostgreSQL.", tone: "error" });
      });
    return () => {
      active = false;
    };
  }, [accessToken, user.businessId, showToast]);

  React.useEffect(() => {
    setIntegrityResult(null);
    setIntegrityInput(selectedDoc?.recordHash ?? "");
  }, [selectedDoc?.id, selectedDoc?.recordHash]);

  React.useEffect(() => {
    if (!activeDocs.find((d) => d.id === selectedDoc?.id) && activeDocs.length > 0) {
      setSelectedDoc(activeDocs[0]);
    }
  }, [activeDocs, selectedDoc]);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setStagedFile(file);
    setUploadProgress(100);
  };

  const handleSubmitDocument = async () => {
    if (!stagedFile || !accessToken) return;
    try {
      const created = await documentApi.uploadWithOcr(accessToken, {
        file: stagedFile,
        docType,
        businessId,
      });
      setApiDocs((prev) => [created, ...prev]);
      setSelectedDoc(created);
      const refreshedAlerts = await documentApi.listAlerts(accessToken);
      setDocAlerts(refreshedAlerts);
      await refreshWorkspace(accessToken);
      setStagedFile(null);
      setUploadProgress(0);
      showToast({
        title: "Document uploaded, analyzed (OCR/NLP) & anchored",
        description: `OCR: ${created.intelligence?.ocrStatus ?? "done"} • Tx: ${created.transactionHash.slice(0, 16)}...`,
        tone: "success",
      });
    } catch {
      try {
        const sha256 = await computeFileSha256Hex(stagedFile);
        const created = await documentApi.register(accessToken, {
          business_id: businessId,
          file_name: stagedFile.name,
          doc_type: docType,
          file_size_bytes: Math.max(1, stagedFile.size),
          sha256_hash: sha256,
        });
        setApiDocs((prev) => [created, ...prev]);
        setSelectedDoc(created);
        await refreshWorkspace(accessToken);
        setStagedFile(null);
        setUploadProgress(0);
        showToast({ title: "Document hash registered to PostgreSQL.", tone: "success" });
      } catch {
        showToast({ title: "Could not upload document to PostgreSQL API.", tone: "error" });
      }
    }
  };

  const handleCheckIntegrity = async () => {
    if (!selectedDoc || !accessToken) return;
    const candidate = integrityInput.trim().toLowerCase();
    if (!candidate) return;
    try {
      const res = await documentApi.checkIntegrity(accessToken, selectedDoc.id, candidate);
      setIntegrityResult(res);
      showToast({
        title: res.matches_registered_hash ? "SHA-256 Integrity Verified" : "Tamper Warning",
        tone: res.matches_registered_hash ? "success" : "error",
      });
    } catch {
      showToast({ title: "Failed to verify SHA-256 integrity on backend.", tone: "error" });
    }
  };

  const statusTone = (status: DocumentRecord["status"]) => {
    if (status === "Verified") return "success";
    if (status === "Processing") return "info";
    if (status === "Rejected") return "danger";
    return "warning";
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Document Verification" },
          ]}
          title="Document Intelligence & Blockchain Integrity"
          description="Private OCR extraction, NLP classification, PII masking, expiry alerts, and SHA-256 DocumentRegistry."
          badge={<StatusBadge tone="success">PostgreSQL + DocumentRegistry Active</StatusBadge>}
        />

        {docAlerts.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <strong>Document Compliance Alerts ({docAlerts.length}):</strong>{" "}
            {docAlerts
              .slice(0, 3)
              .map(
                (a) =>
                  `${a.file_name} (${a.expiry_alert !== "none" ? a.expiry_alert : `${a.missing_fields.length} missing fields`})`,
              )
              .join(" • ")}
          </div>
        )}

        <Card>
          <CardContent className="py-4">
            <div className="grid gap-2 sm:grid-cols-5">
              {WORKFLOW_STEPS.map((step, i) => (
                <div
                  key={step}
                  className="flex items-center gap-2 rounded-lg border border-line bg-surface-subtle px-3 py-2 text-xs font-medium text-ink"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-[#16A36A] to-[#38BDF8] text-[10px] font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="truncate">{step}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upload Supporting Business Document</CardTitle>
            <CardDescription>
              Files are analyzed privately with OCR/NLP and their SHA-256 fingerprints are anchored to DocumentRegistry and PostgreSQL.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="doc-type" className="text-xs font-medium text-ink">
                  Document Category
                </label>
                <select
                  id="doc-type"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilePick(e.dataTransfer.files?.[0]);
                }}
                className="sm:col-span-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-surface-subtle/60 p-5 text-center transition-colors hover:border-[#16A36A]"
              >
                <UploadCloud className="h-6 w-6 text-[#16A36A] dark:text-[#35C982] mb-1.5" />
                <p className="text-xs text-ink">
                  Drag and drop a PDF/image file here, or{" "}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-semibold text-[#16A36A] dark:text-[#35C982] hover:underline"
                  >
                    browse files
                  </button>
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => handleFilePick(e.target.files?.[0])}
                />
              </div>
            </div>

            {stagedFile && (
              <div className="flex flex-col gap-3 rounded-xl border border-[#16A36A]/35 bg-[#16A36A]/8 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 text-xs">
                  <FileText className="h-5 w-5 text-[#16A36A] dark:text-[#35C982] shrink-0" />
                  <div>
                    <p className="font-semibold text-ink">{stagedFile.name}</p>
                    <p className="text-ink-muted">
                      {stagedFile.type || "Document"} &bull; {Math.max(1, Math.round(stagedFile.size / 1024))} KB &bull; Ready ({uploadProgress}%)
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setStagedFile(null)}>
                    Remove File
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => void handleSubmitDocument()}>
                    Submit for Verification
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>All Documents ({activeDocs.length})</CardTitle>
              <CardDescription>Select any row to inspect verification &amp; SHA-256 hash trail</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {activeDocs.length === 0 ? (
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title="No documents uploaded yet"
                  description="Upload a business registration certificate, PAN/mask, or bank statement above to extract fields and anchor SHA-256 on-chain."
                />
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-ink-muted uppercase">
                      <th className="py-2.5 pr-3 font-medium">Document Name</th>
                      <th className="py-2.5 pr-3 font-medium">Upload Date</th>
                      <th className="py-2.5 pr-3 font-medium">Status</th>
                      <th className="py-2.5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {activeDocs.map((doc) => (
                      <tr
                        key={doc.id}
                        onClick={() => setSelectedDoc(doc)}
                        className={`cursor-pointer transition-colors hover:bg-surface-subtle ${
                          selectedDoc?.id === doc.id ? "bg-[#16A36A]/8" : ""
                        }`}
                      >
                        <td className="py-3 pr-3">
                          <p className="font-medium text-ink">{doc.name}</p>
                          <p className="text-[11px] text-ink-muted">{doc.docType}</p>
                        </td>
                        <td className="py-3 pr-3 font-mono text-ink-muted">{doc.uploadDate}</td>
                        <td className="py-3 pr-3">
                          <StatusBadge tone={statusTone(doc.status)}>{doc.status}</StatusBadge>
                        </td>
                        <td className="py-3 text-right space-x-1" onClick={(e) => e.stopPropagation()}>
                          {doc.status !== "Verified" && accessToken && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const updated = await documentApi.verifyDecision(
                                    accessToken,
                                    doc.id,
                                    "Verified",
                                    "Approved via verifier panel",
                                  );
                                  setApiDocs((prev) =>
                                    prev.map((x) => (x.id === updated.id ? updated : x)),
                                  );
                                  setSelectedDoc(updated);
                                  await refreshWorkspace(accessToken);
                                  showToast({ title: "Document verified on-chain", tone: "success" });
                                } catch {
                                  showToast({
                                    title: "Verifier / Super Admin role required to verify on-chain",
                                    tone: "warning",
                                  });
                                }
                              }}
                              title="Verify Document"
                              className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium text-[#16A36A] dark:text-[#35C982] hover:bg-surface-subtle"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Verify
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              if (!accessToken) return;
                              try {
                                await documentApi.remove(accessToken, doc.id);
                                setApiDocs((prev) => prev.filter((x) => x.id !== doc.id));
                                await refreshWorkspace(accessToken);
                              } catch {
                                showToast({ title: "Could not remove document", tone: "error" });
                              }
                            }}
                            aria-label={`Remove ${doc.name}`}
                            className="inline-flex items-center rounded p-1 text-ink-muted hover:text-[#EF4444]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-[#16A36A] dark:text-[#35C982]" />
                  Blockchain Verification Details
                </CardTitle>
                <StatusBadge tone="success">DocumentRegistry Anchor</StatusBadge>
              </div>
              <CardDescription>
                Hash proves file integrity only; official verification requires human/issuer review.
              </CardDescription>
            </CardHeader>
            {selectedDoc && (
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface-subtle p-3">
                  <div>
                    <p className="text-ink-muted">Document ID</p>
                    <p className="font-mono font-semibold text-ink">{selectedDoc.id}</p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Verification Status</p>
                    <StatusBadge tone={statusTone(selectedDoc.status)}>
                      {selectedDoc.status}
                    </StatusBadge>
                  </div>
                  <div className="col-span-2">
                    <p className="text-ink-muted">Record Hash (SHA-256)</p>
                    <p className="font-mono text-[11px] break-all text-ink">
                      {selectedDoc.recordHash}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-ink-muted">Transaction Hash</p>
                    <p className="font-mono text-[11px] break-all text-ink-muted">
                      {selectedDoc.transactionHash}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Timestamp</p>
                    <p className="font-mono text-ink">{selectedDoc.uploadDate}</p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Network</p>
                    <p className="text-ink">{selectedDoc.network}</p>
                  </div>
                </div>

                {selectedDoc.intelligence && (
                  <div className="rounded-xl border border-line bg-surface-subtle/60 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink">OCR &amp; NLP Intelligence</span>
                      <StatusBadge tone="info">{selectedDoc.intelligence.ocrStatus}</StatusBadge>
                    </div>
                    {selectedDoc.intelligence.predictedDocType && (
                      <p className="text-[11px] text-ink-muted">
                        NLP Class:{" "}
                        <strong className="text-ink">
                          {selectedDoc.intelligence.predictedDocType}
                        </strong>{" "}
                        ({Math.round((selectedDoc.intelligence.confidence ?? 0) * 100)}%)
                      </p>
                    )}
                    {selectedDoc.intelligence.expiryAlert &&
                      selectedDoc.intelligence.expiryAlert !== "none" && (
                        <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          Expiry Status: {selectedDoc.intelligence.expiryAlert}
                          {selectedDoc.intelligence.expiresAt
                            ? ` (${selectedDoc.intelligence.expiresAt})`
                            : ""}
                        </p>
                      )}
                    {selectedDoc.intelligence.missingFields &&
                      selectedDoc.intelligence.missingFields.length > 0 && (
                        <p className="text-[11px] text-[#EF4444]">
                          Missing Fields: {selectedDoc.intelligence.missingFields.join(", ")}
                        </p>
                      )}
                  </div>
                )}

                <div>
                  <p className="font-semibold text-ink mb-2">Tamper-Evident SHA-256 Check</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Verify SHA-256 fingerprint"
                      value={integrityInput}
                      onChange={(e) => setIntegrityInput(e.target.value)}
                      placeholder="Paste 64-char SHA-256 hash to check..."
                      className="h-8 flex-1 rounded-lg border border-line bg-surface px-2.5 font-mono text-[11px] text-ink focus:border-[#16A36A] focus:outline-none"
                    />
                    <Button size="sm" variant="outline" onClick={handleCheckIntegrity}>
                      Check Integrity
                    </Button>
                  </div>
                  {integrityResult && (
                    <div
                      className={`mt-2 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                        integrityResult.matches_registered_hash &&
                        integrityResult.chain_integrity_valid
                          ? "border-[#16A36A]/40 bg-[#16A36A]/10 text-[#16A36A] dark:text-[#35C982]"
                          : "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                      }`}
                    >
                      {integrityResult.matches_registered_hash ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      )}
                      <span>{integrityResult.message}</span>
                    </div>
                  )}
                </div>

                <div>
                  <p className="font-semibold text-ink mb-2">Audit Trail</p>
                  <ul className="space-y-2">
                    {selectedDoc.auditTrail.map((entry, idx) => (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-2 border-l-2 border-[#16A36A] pl-2.5"
                      >
                        <div>
                          <p className="font-medium text-ink">{entry.event}</p>
                          <p className="text-[11px] text-ink-muted">{entry.actor}</p>
                        </div>
                        <span className="font-mono text-[10px] text-ink-muted shrink-0">
                          {entry.timestamp}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
