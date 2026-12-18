import type {
  AssistantWeek,
  InboxCounts,
} from '../domain/marketingIndicators.model';
import type {
  AssistantWeekApi,
  InboxCountsApi,
} from './marketingIndicators.interfaces';
import {
  toAssistantWeekDomain,
  toInboxCountsDomain,
} from './marketingIndicators.transform';

export class MarketingIndicatorsServiceClass {
  constructor(
    private readonly inboxApi: InboxCountsApi,
    private readonly assistantApi: AssistantWeekApi
  ) {}

  async inboxCounts(): Promise<InboxCounts> {
    const result = await this.inboxApi.countConversations();
    if (!result.success) throw new Error(result.error);
    return toInboxCountsDomain(result.data);
  }

  async assistantWeek(): Promise<AssistantWeek> {
    const result = await this.assistantApi.getWeeklySummary();
    if (!result.success) throw new Error(result.error);
    return toAssistantWeekDomain(result.data);
  }
}
