import * as React from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/common/Button";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAppState } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { querySchemeAssistantDemo } from "@/services/schemeService";
import { formatINR } from "@/utils/formatters";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  citations?: { sourceTitle: string; issuingDepartment: string; sourceUrl: string }[];
}

interface ConversationThread {
  id: string;
  title: string;
  messages: ChatMessage[];
}

const SUGGESTED_PROMPTS = [
  "How can I improve my business profit?",
  "Which government schemes might suit my business?",
  "Analyze my monthly expenses.",
  "How do I expand my small business?",
  "Help me create a business plan.",
];

export function AIAssistant() {
  const { user } = useAppState();
  const { showToast } = useToast();

  const initialThread: ConversationThread = {
    id: "thread-1",
    title: "Profit & Scheme Advisory",
    messages: [
      {
        id: "m-welcome",
        role: "assistant",
        content: `Namaste ${user.fullName}. I am your RuralBiz AI Assistant (Frontend Demo Mode). Ask about improving margins for ${user.businessName}, reviewing monthly expenses, or exploring government schemes.`,
        timestamp: "Now",
      },
    ],
  };

  const [threads, setThreads] = React.useState<ConversationThread[]>([initialThread]);
  const [activeId, setActiveId] = React.useState("thread-1");
  const [input, setInput] = React.useState("");
  const [isTyping, setIsTyping] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [attachedName, setAttachedName] = React.useState<string | null>(null);

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0];

  const generateDemoReply = (prompt: string): Omit<ChatMessage, "id" | "role" | "timestamp"> => {
    const q = prompt.toLowerCase();
    const profit = user.monthlyRevenue - user.monthlyExpenses;
    if (q.includes("scheme") || q.includes("mudra") || q.includes("pmegp")) {
      const rag = querySchemeAssistantDemo(prompt);
      return { content: rag.answer, citations: rag.citations };
    }
    if (q.includes("expense") || q.includes("cost")) {
      return {
        content: `Demo Analysis for ${user.businessName}: Your current monthly expenses are ${formatINR(user.monthlyExpenses)} against ${formatINR(user.monthlyRevenue)} revenue (estimated surplus: ${formatINR(profit)}). Review wholesale inventory restocking (~72% of typical retail costs) and freight consolidation to improve cash retention.`,
      };
    }
    if (q.includes("plan") || q.includes("expand") || q.includes("profit")) {
      return {
        content: `Demo Recommendation: To grow ${user.businessCategory} in ${user.businessLocation}, focus on: (1) bundling high-turnover staples, (2) keeping at least ${formatINR(Math.round(user.monthlyExpenses * 1.5))} as working-capital buffer, and (3) preparing verified Udyam & bank ledger records on the Documents page before applying for formal bank credit.`,
      };
    }
    return {
      content: `Prototype Assistant Response (Mock Engine): For ${user.businessName}, you can inspect cash-flow projections on Financial Insights, risk indicators on Risk Assessment, or official schemes with citations on Government Schemes. Connect the FastAPI LLM/RAG backend for live conversational AI.`,
    };
  };

  const handleSend = (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt) return;

    const nowTime = new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: attachedName ? `${prompt} [Attached: ${attachedName}]` : prompt,
      timestamp: nowTime,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: t.messages.length <= 1 ? prompt.slice(0, 32) : t.title,
              messages: [...t.messages, userMsg],
            }
          : t,
      ),
    );
    if (!text) setInput("");
    setAttachedName(null);
    setIsTyping(true);

    window.setTimeout(() => {
      const reply = generateDemoReply(prompt);
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: reply.content,
        citations: reply.citations,
        timestamp: new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id ? { ...t, messages: [...t.messages, botMsg] } : t,
        ),
      );
      setIsTyping(false);
    }, 350);
  };

  const handleNewConversation = () => {
    const id = `thread-${Date.now()}`;
    const newThread: ConversationThread = {
      id,
      title: "New Advisory Chat",
      messages: [
        {
          id: `welcome-${Date.now()}`,
          role: "assistant",
          content: `Started a new advisory conversation for ${user.businessName} (Frontend Demo Mode).`,
          timestamp: "Now",
        },
      ],
    };
    setThreads((prev) => [newThread, ...prev]);
    setActiveId(id);
  };

  const handleClearChat = () => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              messages: [initialThread.messages[0]],
            }
          : t,
      ),
    );
    showToast({ title: "Conversation cleared", tone: "info" });
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      showToast({ title: "Copy unavailable in this browser context", tone: "warning" });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "AI Assistant" },
          ]}
          title="AI Chat Assistant"
          description="Contextual business advisory interface ready for FastAPI LLM & RAG integration."
          badge={<StatusBadge tone="violet">Mock Response Engine (API Ready)</StatusBadge>}
          actions={
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleClearChat}>
                <Trash2 className="h-3.5 w-3.5" /> Clear Chat
              </Button>
              <Button variant="primary" size="sm" onClick={handleNewConversation}>
                <Plus className="h-3.5 w-3.5" /> New Conversation
              </Button>
            </div>
          }
        />

        <div className="grid gap-4 lg:grid-cols-12 min-h-[540px]">
          <div className="rounded-xl border border-line bg-surface p-3 lg:col-span-3 space-y-2.5 shadow-card">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Conversations
            </p>
            <div className="space-y-1">
              {threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  className={`w-full rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    t.id === activeThread.id
                      ? "bg-[#16A36A]/12 text-[#16A36A] dark:text-[#35C982]"
                      : "text-ink hover:bg-surface-subtle"
                  }`}
                >
                  <p className="truncate">{t.title}</p>
                  <p className="text-[10px] text-ink-muted">{t.messages.length} messages</p>
                </button>
              ))}
            </div>

            <div className="border-t border-line pt-3 px-2 space-y-1.5 text-[11px]">
              <p className="font-semibold text-ink flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[#8B5CF6]" /> Active Context
              </p>
              <p className="text-ink-muted">{user.businessName}</p>
              <p className="font-mono text-ink">
                Rev: {formatINR(user.monthlyRevenue)}/mo
              </p>
            </div>
          </div>

          <div className="flex flex-col rounded-xl border border-line bg-surface lg:col-span-9 shadow-card overflow-hidden">
            <div className="flex flex-wrap gap-1.5 border-b border-line bg-surface-subtle/60 px-4 py-2.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:border-[#16A36A] hover:text-[#16A36A] dark:hover:text-[#35C982]"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 max-h-[400px]">
              {activeThread.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-gradient-to-r from-[#10243A] to-[#1A3B5C] text-white dark:from-[#16A36A] dark:to-[#1FA872]"
                        : "border border-line bg-surface-subtle text-ink"
                    }`}
                  >
                    <p>{msg.content}</p>
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {msg.citations.map((c) => (
                          <a
                            key={c.sourceUrl}
                            href={c.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-start justify-between gap-2 rounded-lg border border-line bg-surface p-2.5 text-xs text-ink hover:border-[#16A36A]"
                          >
                            <div>
                              <p className="font-semibold">{c.sourceTitle}</p>
                              <p className="text-[10px] text-ink-muted">{c.issuingDepartment}</p>
                            </div>
                            <ExternalLink className="h-3 w-3 shrink-0 text-[#38BDF8]" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-ink-muted">
                    <span>{msg.timestamp}</span>
                    {msg.role === "assistant" && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-[#16A36A]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-subtle px-3 py-2 text-xs text-ink-muted">
                  RuralBiz AI is preparing response...
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="border-t border-line p-3 space-y-2"
            >
              {attachedName && (
                <div className="flex items-center justify-between rounded-lg bg-[#16A36A]/10 px-3 py-1 text-xs text-ink">
                  <span>Attached: {attachedName}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedName(null)}
                    className="text-[#EF4444]"
                  >
                    Remove
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:bg-surface-subtle hover:text-ink">
                  <Paperclip className="h-4 w-4" />
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setAttachedName(e.target.files?.[0]?.name ?? null)}
                  />
                </label>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about profit margins, business plans, or schemes..."
                  className="h-9 flex-1 rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-[#16A36A] focus:outline-none"
                />
                <Button type="submit" variant="primary" size="md">
                  <Send className="h-4 w-4" /> Send
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
