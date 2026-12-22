'use client';

import { withStage } from '../../domain/smsReminders.model';
import { SmsRemindersService } from '../../infrastructure';
import { useSmsRemindersChange } from './useSmsRemindersChange.mutation';

/** One thing at a time: each control saves on its own. */
type SmsRuleChange = { enabled: boolean } | { sendTime: string };

export interface UpdateSmsRule {
  update: (
    slug: string,
    change: SmsRuleChange,
    options?: { onError?: () => void }
  ) => void;
  /** The stage being saved, if any. */
  savingSlug: string | undefined;
  failure: { slug: string; error: Error } | null;
}

/**
 * One per control, so each has its own saving state. It lives above the chosen
 * stage: a failure is still told after moving on to another one.
 */
export function useUpdateSmsRule(): UpdateSmsRule {
  const { mutate, isPending, error, variables } = useSmsRemindersChange(
    async ({ slug, change }: { slug: string; change: SmsRuleChange }) => {
      const saved = await SmsRemindersService.updateRule(slug, change);
      // Only what this change touched: the time and the switch can be saving
      // at once, and the slower answer may carry the other one's old value.
      return 'enabled' in change
        ? { slug, enabled: saved.enabled }
        : { slug, sendTime: saved.sendTime };
    },
    withStage
  );
  return {
    update: (slug, change, options) => mutate({ slug, change }, options),
    savingSlug: isPending ? variables.slug : undefined,
    failure: error && variables ? { slug: variables.slug, error } : null,
  };
}
