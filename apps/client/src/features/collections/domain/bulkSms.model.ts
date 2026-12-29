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
  createdBy: string | null;
  createdAt: string;
}

export interface BulkSmsCampaigns {
  total: number;
  /** Newest first. */
  items: BulkSmsCampaign[];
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
  campaign: BulkSmsCampaign;
  total: number;
  items: BulkSmsRecipient[];
}

export interface BulkSmsRecipientsFilters {
  status?: Exclude<BulkSmsRecipient['status'], 'pending'>;
  search?: string;
}

export function isInProgress({
  status,
}: Pick<BulkSmsCampaign, 'status'>): boolean {
  return status === 'pending' || status === 'running';
}

export function formatCount(count: number): string {
  return count.toLocaleString('es-VE');
}

/** `1 cliente`, `1.234 clientes`. */
export function formatCustomers(count: number): string {
  return `${formatCount(count)} ${count === 1 ? 'cliente' : 'clientes'}`;
}

/** How far it got, e.g. `55 de 120`. Saba updates the counts every 25 customers. */
export function describeProgress({
  total,
  sent,
  failed,
  skipped,
}: BulkSmsCampaign): string {
  return `${formatCount(sent + failed + skipped)} de ${formatCount(total)}`;
}

/** e.g. `50 enviados · 2 fallidos · 3 omitidos`. */
export function describeResults({
  sent,
  failed,
  skipped,
}: BulkSmsCampaign): string {
  return `${formatCount(sent)} enviados · ${formatCount(failed)} fallidos · ${formatCount(skipped)} omitidos`;
}

/** Why a recipient did not get it. Saba only skips those without a phone, and says so in English. */
export function describeFailure({
  status,
  error,
}: BulkSmsRecipient): string | null {
  return status === 'skipped' ? 'Sin teléfono' : error;
}
