import type {
  TAssistantWeeklySummary,
  TConversationCounts,
} from '@repo/schemas';
import type {
  AssistantWeek,
  InboxCounts,
} from '../domain/marketingIndicators.model';

export function toInboxCountsDomain(dto: TConversationCounts): InboxCounts {
  return { open: dto.open, needsAgent: dto.needsAgent };
}

export function toAssistantWeekDomain(
  dto: TAssistantWeeklySummary
): AssistantWeek {
  return {
    conversations: dto.conversations,
    resolvedWithoutPerson: dto.resolvedWithoutPerson,
  };
}
