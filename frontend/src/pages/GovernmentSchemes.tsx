import * as React from "react";
import { CheckCircle2, ExternalLink, Search, Send, ShieldCheck } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { EmptyState } from "@/components/common/EmptyState";
import { Modal } from "@/components/common/Modal";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import type { GovernmentScheme } from "@/data/mockData";
import { resolveActiveBusinessId } from "@/services/financeMlService";
import {
  checkSchemeEligibilityApi,
  fetchBackendSchemes,
  querySchemeRagApi,
  type EligibilityMatchResult,
  type SchemeRagAnswer,
} from "@/services/schemeService";

const QUICK_QUESTIONS = [
  "Which schemes may be suitable for my business?",
  "What documents are generally required?",
  "What are the eligibility requirements for women or artisan businesses?",
  "How can I apply for PMEGP or MUDRA?",
];

export function GovernmentSchemes() {
  const { user, accessToken } = useAppState();
  const { showToast } = useToast();
  const [query, setQuery] = React.useState("");
  const [level, setLevel] = React.useState("All");
  const [category, setCategory] = React.useState("All");
  const [selectedScheme, setSelectedScheme] = React.useState<GovernmentScheme | null>(null);
  const [apiSchemes, setApiSchemes] = React.useState<GovernmentScheme[]>([]);
  const [schemesLoading, setSchemesLoading] = React.useState(true);
  const [businessId, setBusinessId] = React.useState<string | null>(user.businessId);

  const [eligFlags, setEligFlags] = React.useState({
    is_woman_owned: false,
    is_sc_st: false,
    shg_member: false,
  });
  const [eligMatches, setEligMatches] = React.useState<EligibilityMatchResult[]>([]);
  const [eligLoading, setEligLoading] = React.useState(false);

  const [ragQuestion, setRagQuestion] = React.useState("");
  const [ragLoading, setRagLoading] = React.useState(false);
  const [ragHistory, setRagHistory] = React.useState<
    { question: string; response: SchemeRagAnswer }[]
  >([]);

  React.useEffect(() => {
    let active = true;
    setSchemesLoading(true);
    fetchBackendSchemes({ query, level, category })
      .then((rows) => {
        if (!active) return;
        setApiSchemes(rows ?? []);
      })
      .finally(() => {
        if (active) setSchemesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, level, category]);

  React.useEffect(() => {
    if (!accessToken) return;
    if (user.businessId) {
      setBusinessId(user.businessId);
      return;
    }
    let active = true;
    resolveActiveBusinessId(accessToken)
      .then((id) => {
        if (active && id) setBusinessId(id);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [accessToken, user.businessId]);

  const filteredSchemes = apiSchemes;

  const handleCheckEligibility = async () => {
    if (!accessToken) return;
    setEligLoading(true);
    try {
      const matches = await checkSchemeEligibilityApi(accessToken, {
        business_id: businessId,
        business_category: user.businessCategory || "Micro Enterprise",
        initial_investment: user.initialInvestment,
        employees: user.employees,
        ...eligFlags,
      });
      setEligMatches(matches);
      showToast({ title: `Evaluated ${matches.length} PostgreSQL government schemes.`, tone: "success" });
    } catch {
      showToast({ title: "Could not evaluate scheme eligibility.", tone: "error" });
    } finally {
      setEligLoading(false);
    }
  };

  const handleAskRag = async (qText?: string) => {
    const prompt = (qText ?? ragQuestion).trim();
    if (!prompt || !accessToken) return;
    if (!qText) setRagQuestion("");

    setRagLoading(true);
    try {
      const response = await querySchemeRagApi(accessToken, {
        question: prompt,
        business_id: businessId,
        ...eligFlags,
      });
      setRagHistory((prev) => [...prev, { question: prompt, response }]);
      if (response.blocked) {
        showToast({
          title: "Query blocked by RAG security guardrail",
          tone: "warning",
        });
      }
    } catch {
      showToast({
        title: "RAG API request failed",
        description: "Ensure FastAPI and PostgreSQL are running cleanly.",
        tone: "error",
      });
    } finally {
      setRagLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Government Schemes" },
          ]}
          title="Government Scheme Discovery & RAG"
          description="Search verified Central & State schemes, check rule-based eligibility, and ask the cited vector RAG assistant."
          badge={
            <StatusBadge tone="success">
              {schemesLoading ? "Loading PostgreSQL..." : "Live Vector RAG & Eligibility DB"}
            </StatusBadge>
          }
        />

        {/* Personalized Eligibility Engine */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#16A36A]" />
                  Personalized Scheme Eligibility Engine
                </CardTitle>
                <CardDescription>
                  Matches {user.businessCategory} ({user.employees} employees) against scheme rules. Never guarantees approval.
                </CardDescription>
              </div>
              <Button size="sm" isLoading={eligLoading} onClick={handleCheckEligibility}>
                Check Scheme Eligibility
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-4 text-xs text-ink">
              {[
                { key: "is_woman_owned", label: "Woman-owned enterprise" },
                { key: "is_sc_st", label: "SC / ST promoter" },
                { key: "shg_member", label: "Rural SHG member" },
              ].map((opt) => (
                <label key={opt.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eligFlags[opt.key as keyof typeof eligFlags]}
                    onChange={(e) =>
                      setEligFlags({
                        ...eligFlags,
                        [opt.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#16A36A]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            {eligMatches.length > 0 && (
              <div className="grid gap-3 md:grid-cols-2">
                {eligMatches.slice(0, 4).map((m) => (
                  <div
                    key={m.scheme_id}
                    className="rounded-lg border border-line bg-surface-subtle/70 p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{m.name}</span>
                      <StatusBadge tone={m.match_score >= 75 ? "success" : "warning"}>
                        {m.match_score}% Match
                      </StatusBadge>
                    </div>
                    <p className="text-[11px] font-medium text-[#16A36A] dark:text-[#35C982]">
                      {m.eligibility_status}
                    </p>
                    <ul className="space-y-0.5 text-[11px] text-ink-muted">
                      {m.matched_reasons.slice(0, 2).map((r) => (
                        <li key={r} className="flex items-start gap-1">
                          <CheckCircle2 className="h-3 w-3 shrink-0 mt-0.5 text-[#16A36A]" />
                          <span>{r}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-ink-muted">
                      <span>Verified: {m.last_verified_date}</span>
                      <a
                        href={m.official_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline"
                      >
                        Official Portal <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5 grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by scheme name, dairy, retail, artisan..."
                aria-label="Search government schemes"
                className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by government level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-sm text-ink"
            >
              <option value="All">All Levels</option>
              <option value="Central Government">Central Government</option>
              <option value="State Government">State Government</option>
            </select>

            <select
              aria-label="Filter by scheme category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-sm text-ink"
            >
              <option value="All">All Categories</option>
              <option value="Loan Schemes">Loan Schemes</option>
              <option value="Subsidy Schemes">Subsidy Schemes</option>
              <option value="Training Schemes">Training Schemes</option>
              <option value="Financial Assistance">Financial Assistance</option>
            </select>
          </CardContent>
        </Card>

        {filteredSchemes.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching schemes found"
            description="Adjust your search keyword or reset the Central/State and category filters."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setLevel("All");
                  setCategory("All");
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredSchemes.map((scheme) => (
              <Card key={scheme.id} className="flex flex-col justify-between overflow-hidden">
                <div className="h-1 bg-gradient-to-r from-[#6366F1] via-[#38BDF8] to-[#16A36A]" />
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <StatusBadge tone={scheme.level === "Central Government" ? "navy" : "info"}>
                      {scheme.level}
                    </StatusBadge>
                    <StatusBadge tone="success">{scheme.category}</StatusBadge>
                  </div>
                  <CardTitle className="text-base">{scheme.name}</CardTitle>
                  <CardDescription>{scheme.department}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-ink-muted leading-relaxed">{scheme.description}</p>
                  <div className="rounded-lg bg-surface-subtle p-3 text-xs">
                    <span className="font-semibold text-ink">Benefits Summary: </span>
                    <span className="text-ink-muted">{scheme.financialBenefits}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <a
                      href={scheme.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline"
                    >
                      {scheme.officialSourceTitle}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedScheme(scheme)}
                    >
                      View Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Ask About Government Schemes</CardTitle>
                <CardDescription>
                  Semantic retrieval with prompt-injection guardrails and mandatory source citations.
                </CardDescription>
              </div>
              <StatusBadge tone="success">
                PostgreSQL Vector RAG Active
              </StatusBadge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => handleAskRag(q)}
                  className="rounded-full border border-line bg-surface-subtle px-3 py-1 text-xs text-ink hover:border-[#16A36A] hover:text-[#16A36A] dark:hover:text-[#35C982]"
                >
                  {q}
                </button>
              ))}
            </div>

            {ragHistory.length > 0 && (
              <div className="space-y-3 rounded-xl border border-line bg-surface-subtle/60 p-4 max-h-96 overflow-y-auto">
                {ragHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 border-b border-line pb-3 last:border-b-0 last:pb-0"
                  >
                    <p className="text-xs font-semibold text-ink">Q: {item.question}</p>
                    <p className="text-xs text-ink leading-relaxed">{item.response.answer}</p>
                    <div className="grid gap-2 sm:grid-cols-2 pt-1">
                      {item.response.citations.map((cite) => (
                        <a
                          key={cite.sourceUrl}
                          href={cite.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-start justify-between gap-2 rounded-lg border border-line bg-surface p-2.5 text-xs hover:border-[#16A36A]"
                        >
                          <div>
                            <p className="font-semibold text-ink">{cite.sourceTitle}</p>
                            <p className="text-[11px] text-ink-muted">{cite.issuingDepartment}</p>
                            {cite.lastVerifiedDate && (
                              <p className="text-[10px] text-ink-muted mt-0.5">
                                Last verified: {cite.lastVerifiedDate}
                              </p>
                            )}
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskRag();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={ragQuestion}
                onChange={(e) => setRagQuestion(e.target.value)}
                placeholder="Ask about eligibility, documents, or application steps..."
                className="h-10 flex-1 rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
              />
              <Button type="submit" variant="primary" isLoading={ragLoading}>
                <Send className="h-4 w-4" /> Ask
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={Boolean(selectedScheme)}
        onClose={() => setSelectedScheme(null)}
        title={selectedScheme?.name ?? ""}
        description={selectedScheme?.department}
        footer={
          selectedScheme && (
            <div className="flex items-center gap-2">
              <a href={selectedScheme.officialUrl} target="_blank" rel="noreferrer">
                <Button variant="primary" size="sm">
                  Visit Official Portal <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </a>
              <Button variant="outline" size="sm" onClick={() => setSelectedScheme(null)}>
                Close
              </Button>
            </div>
          )
        }
      >
        {selectedScheme && (
          <div className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-ink mb-1">Eligibility Criteria (Reference)</p>
              <ul className="list-disc pl-5 space-y-1 text-ink-muted">
                {selectedScheme.eligibilityCriteria.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-ink mb-1">Required Documents</p>
              <ul className="list-disc pl-5 space-y-1 text-ink-muted">
                {selectedScheme.requiredDocuments.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-ink mb-1">Application Process</p>
              <ol className="list-decimal pl-5 space-y-1 text-ink-muted">
                {selectedScheme.applicationProcess.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </div>
            <p className="rounded-lg bg-surface-subtle p-2.5 text-[11px] text-ink-muted">
              {selectedScheme.lastVerifiedLabel}
            </p>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
