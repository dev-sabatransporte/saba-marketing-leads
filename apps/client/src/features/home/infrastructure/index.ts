import { getAPIClient } from '@/lib/api';
import { MarketingIndicatorsServiceClass } from './marketingIndicators.service';

const api = getAPIClient();
export const MarketingIndicatorsService = new MarketingIndicatorsServiceClass(
  api.v1.whatsapp,
  api.v1.assistant
);
