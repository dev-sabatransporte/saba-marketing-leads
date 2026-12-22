import { getAPIClient } from '@/lib/api';
import { CollectionsIndicatorsServiceClass } from './collectionsIndicators.service';
import { MarketingIndicatorsServiceClass } from './marketingIndicators.service';

const api = getAPIClient();
export const MarketingIndicatorsService = new MarketingIndicatorsServiceClass(
  api.v1.whatsapp,
  api.v1.assistant
);
export const CollectionsIndicatorsService =
  new CollectionsIndicatorsServiceClass(api.v1.collections);
