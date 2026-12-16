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
import { useAppState, type SupportedLanguage } from "@/context/AppStateContext";
import { useToast } from "@/context/ToastContext";
import { assistantApi } from "@/services/assistantService";
import { resolveActiveBusinessId } from "@/services/financeMlService";
import { formatINR } from "@/utils/formatters";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  toolsUsed?: string[];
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
  const { user, settings, accessToken } = useAppState();
  const { showToast } = useToast();
  const [chatLanguage, setChatLanguage] = React.useState<SupportedLanguage>(settings.language);
  const [businessId, setBusinessId] = React.useState<string | null>(user.businessId);

  const initialThread: ConversationThread = {
    id: "thread-new",
    title: "New RuralBiz AI Conversation",
    messages: [
      {
        id: "m-welcome",
        role: "assistant",
        content: `Namaste ${user.fullName || "Entrepreneur"}. I am your RuralBiz AI Assistant connected live to PostgreSQL. Ask about margins${user.businessName ? ` for ${user.businessName}` : ""}, monthly expenses, risk warnings, or government schemes.`,
        timestamp: "Now",
      },
    ],
  };

  const [threads, setThreads] = React.useState<ConversationThread[]>([initialThread]);
  const [activeId, setActiveId] = React.useState("thread-new");
  const [input, setInput] = React.useState("");
  const [isTyping, setIsTyping] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [attachedName, setAttachedName] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!accessToken) return;
    let active = true;
    const bizPromise = user.businessId
      ? Promise.resolve(user.businessId)
      : resolveActiveBusinessId(accessToken);
    Promise.all([bizPromise, assistantApi.listConversations(accessToken)])
      .then(([bizId, convs]) => {
        if (!active) return;
        if (bizId) setBusinessId(bizId);
        if (convs.length > 0) {
          const loaded: ConversationThread[] = convs.map((c) => ({
            id: c.id,
            title: c.title,
            messages: [],
          }));
          setThreads(loaded);
          setActiveId(loaded[0].id);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [accessToken, user.businessId]);

  React.useEffect(() => {
    if (!accessToken || activeId.startsWith("thread-")) return;
    let active = true;
    assistantApi
      .getConversationDetail(accessToken, activeId)
      .then((detail) => {
        if (!active) return;
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeId
              ? {
                  ...t,
                  messages: (Array.isArray(detail?.messages) ? detail.messages : []).map((m) => ({
                    id: m.id,
                    role: m.role,
                    content: m.content,
                    timestamp: new Date(m.created_at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                    toolsUsed: m.tools_used,
                    citations: (m.citations ?? []).map((c) => ({
                      sourceTitle: c.source_title,
                      issuingDepartment: c.issuing_authority,
                      sourceUrl: c.official_url,
                    })),
                  })),
                }
              : t,
          ),
        );
      })
      .catch(() => {
        // Skip silently
      });
    return () => {
      active = false;
    };
  }, [activeId, accessToken]);

  const activeThread = threads.find((t) => t.id === activeId) ?? threads[0];

  const handleSend = async (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt || !accessToken) return;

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

    const targetThreadId = activeThread.id;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === targetThreadId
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

    try {
      const res = await assistantApi.sendChat(accessToken, {
        message: prompt,
        conversation_id: targetThreadId.startsWith("thread-") ? null : targetThreadId,
        business_id: businessId,
        language: chatLanguage,
        channel: "chat",
      });
      const botMsg: ChatMessage = {
        id: res.assistant_message.id,
        role: "assistant",
        content: res.assistant_message.content,
        toolsUsed: res.tools_used,
        citations: res.assistant_message.citations.map((c) => ({
          sourceTitle: c.source_title,
          issuingDepartment: c.issuing_authority,
          sourceUrl: c.official_url,
        })),
        timestamp: new Date(res.assistant_message.created_at).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId
            ? { ...t, id: res.conversation_id, messages: [...t.messages, botMsg] }
            : t,
        ),
      );
      setActiveId(res.conversation_id);
    } catch {
      showToast({
        title: "Assistant API request failed",
        description: "Verify FastAPI & PostgreSQL are running cleanly.",
        tone: "error",
      });
    } finally {
      setIsTyping(false);
    }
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
          content: `Started a new advisory conversation${user.businessName ? ` for ${user.businessName}` : ""} (PostgreSQL Synced).`,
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
          title="Multilingual AI Chat Assistant"
          description="Contextual advisory in English, Hindi & Bengali with authorized business tools and cited scheme RAG."
          badge={
            <StatusBadge tone="success">
              Live EN/HI/BN PostgreSQL Tools
            </StatusBadge>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Assistant language"
                value={chatLanguage}
                onChange={(e) => setChatLanguage(e.target.value as SupportedLanguage)}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink"
              >
                <option value="English">English (EN)</option>
                <option value="Hindi">Hindi (HI)</option>
                <option value="Bengali">Bengali (BN)</option>
              </select>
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
                    {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {msg.toolsUsed.map((tool) => (
                          <span
                            key={tool}
                            className="rounded-full bg-[#16A36A]/15 px-2 py-0.5 font-mono text-[10px] text-[#16A36A] dark:text-[#35C982]"
                          >
                            tool: {tool}
                          </span>
                        ))}
                      </div>
                    )}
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
