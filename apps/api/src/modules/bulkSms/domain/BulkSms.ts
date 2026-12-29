/** Who a bulk SMS goes to: the customers with a delivered motorcycle. */
export interface BulkSmsPreview {
  total: number;
  withPhone: number;
  withoutPhone: number;
  /** A few of them. */
  sample: {
    applicationId: string;
    clientName: string | null;
    phone: string | null;
  }[];
}

export interface StartedBulkSms {
  campaignId: string;
  total: number;
}

export interface BulkSmsCampaign {
  id: string;
  message: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  total: number;
  sent: number;
  failed: number;
  /** Without a phone. */
  skipped: number;
  /** Why the whole campaign stopped. */
  error: string | null;
  /** Name of who started it. */
  createdBy: string | null;
  createdAt: string;
}

export interface BulkSmsCampaigns {
  total: number;
  /** Newest first. */
  items: BulkSmsCampaign[];
}

export interface BulkSmsRecipientsFilters {
  status?: 'sent' | 'failed' | 'skipped';
  search?: string;
}

export interface BulkSmsRecipient {
  id: string;
  clientName: string | null;
  phone: string | null;
  status: 'pending' | 'sent' | 'failed' | 'skipped';
  error: string | null;
  createdAt: string;
}

export interface BulkSmsRecipients {
  /** Its counts grow while it is being sent. */
  campaign: BulkSmsCampaign;
  /** Of those that match the filters. */
  total: number;
  items: BulkSmsRecipient[];
}
