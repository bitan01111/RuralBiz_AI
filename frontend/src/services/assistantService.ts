const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export interface AssistantCitationDto {
  scheme_name?: string;
  source_title: string;
  issuing_authority: string;
  official_url: string;
  last_verified_date?: string;
}

export interface AssistantMessageDto {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  language: string;
  intent: string;
  tools_used: string[];
  citations: AssistantCitationDto[];
  blocked_by_guardrail: boolean;
  created_at: string;
}

export interface ConversationSummaryDto {
  id: string;
  user_id: string;
  business_id: string | null;
  title: string;
  language: string;
  channel: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface AssistantChatResponseDto {
  conversation_id: string;
  language: string;
  intent: string;
  blocked: boolean;
  tools_used: string[];
  user_message: AssistantMessageDto;
  assistant_message: AssistantMessageDto;
}

async function assistantJson<T>(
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

export const assistantApi = {
  sendChat: (
    accessToken: string,
    payload: {
      message: string;
      conversation_id?: string | null;
      business_id?: string | null;
      language?: string;
      channel?: "chat" | "voice";
    },
  ) =>
    assistantJson<AssistantChatResponseDto>("/assistant/chat", accessToken, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listConversations: (accessToken: string) =>
    assistantJson<ConversationSummaryDto[]>("/assistant/conversations", accessToken),

  getConversationDetail: (accessToken: string, conversationId: string) =>
    assistantJson<{
      conversation: ConversationSummaryDto;
      messages: AssistantMessageDto[];
    }>(`/assistant/conversations/${conversationId}`, accessToken),

  deleteConversation: (accessToken: string, conversationId: string) =>
    assistantJson<void>(`/assistant/conversations/${conversationId}`, accessToken, {
      method: "DELETE",
    }),
};
