import * as React from "react";
import { CheckCircle2, FileText, ShieldCheck, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import type { DocumentRecord } from "@/data/mockData";
import { createDemoDocumentRecord } from "@/services/documentService";

const DOC_TYPES = [
  "Business Registration Certificate",
  "PAN-Related Business Documentation",
  "Aadhaar-Related Business Documentation (Masked Only)",
  "Bank Statements",
  "Income Records",
  "Other Supporting Document",
];

const WORKFLOW_STEPS = [
  "Upload Document",
  "Validation",
  "Verification",
  "Blockchain Record (Demo)",
  "Verified Status",
];

export function Documents() {
  const { documents, addDocument, updateDocumentStatus, removeDocument } = useAppState();
  const { showToast } = useToast();

  const [docType, setDocType] = React.useState(DOC_TYPES[0]);
  const [stagedFile, setStagedFile] = React.useState<File | null>(null);
  const [selectedDoc, setSelectedDoc] = React.useState<DocumentRecord>(documents[0]);
  const [uploadProgress, setUploadProgress] = React.useState(0);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!documents.find((d) => d.id === selectedDoc?.id) && documents.length > 0) {
      setSelectedDoc(documents[0]);
    }
  }, [documents, selectedDoc]);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setStagedFile(file);
    setUploadProgress(100);
  };

  const handleSubmitDocument = async () => {
    if (!stagedFile) return;
    const record = await createDemoDocumentRecord(stagedFile, docType);
    addDocument(record);
    setSelectedDoc(record);
    setStagedFile(null);
    setUploadProgress(0);
    showToast({
      title: "Document staged for verification (Demo)",
      description: `Local SHA-256 computed for ${record.name}.`,
      tone: "success",
    });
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
          title="Document Verification & Integrity"
          description="Privacy-first document workflow. Do not upload raw Aadhaar numbers or sensitive personal IDs in demonstration mode."
          badge={<StatusBadge tone="warning">Simulated Blockchain Hashes</StatusBadge>}
        />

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
              Files remain in your local browser session in prototype mode; SHA-256 fingerprints are
              computed locally.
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
              <CardTitle>All Documents ({documents.length})</CardTitle>
              <CardDescription>Select any row to inspect verification &amp; demo hash trail</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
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
                  {documents.map((doc) => (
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
                        {doc.status !== "Verified" && (
                          <button
                            type="button"
                            onClick={() => updateDocumentStatus(doc.id, "Verified")}
                            title="Simulate Verifier Approval"
                            className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium text-[#16A36A] dark:text-[#35C982] hover:bg-surface-subtle"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Verify
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeDocument(doc.id)}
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
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-[#16A36A] dark:text-[#35C982]" />
                  Blockchain Verification Details
                </CardTitle>
                <StatusBadge tone="neutral">Demo Record</StatusBadge>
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
                    <p className="text-ink-muted">Transaction Hash (Demonstration)</p>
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
