/** Of every page of the list. */
export const BULK_SMS_CAMPAIGNS_QUERY_KEY = [
  'collections',
  'bulkSms',
  'campaigns',
] as const;

/** How often the progress of a campaign is asked for while it is being sent. */
export const BULK_SMS_PROGRESS_MS = 3_000;

/**
 * How often the list looks for campaigns it does not know yet: someone else's,
 * or one that Saba created after its answer to the start was lost.
 */
export const BULK_SMS_NEW_CAMPAIGNS_MS = 15_000;
