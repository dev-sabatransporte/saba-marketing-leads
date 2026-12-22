import type { RemindersToday } from '../domain/collectionsIndicators.model';
import type { RemindersTodayApi } from './collectionsIndicators.interfaces';
import { toRemindersTodayDomain } from './collectionsIndicators.transform';

export class CollectionsIndicatorsServiceClass {
  constructor(private readonly remindersApi: RemindersTodayApi) {}

  async remindersToday(): Promise<RemindersToday> {
    const result = await this.remindersApi.getRemindersToday();
    if (!result.success) throw new Error(result.error);
    return toRemindersTodayDomain(result.data);
  }
}
