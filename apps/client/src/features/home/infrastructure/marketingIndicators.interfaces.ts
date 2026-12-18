import type {
  TAssistantWeeklySummary,
  TConversationCounts,
} from '@repo/schemas';
import type { Safe } from '@repo/utils';

/** Port: the inbox counts from the API. */
export interface InboxCountsApi {
  countConversations(): Promise<Safe<TConversationCounts>>;
}

/** Port: the assistant weekly summary from the API. */
export interface AssistantWeekApi {
  getWeeklySummary(): Promise<Safe<TAssistantWeeklySummary>>;
}
