import { DomainException } from '../../../../infrastructure/errors/DomainException';

export class BulkSmsUnavailableException extends DomainException {
  constructor(cause?: unknown) {
    super('BULK_SMS_UNAVAILABLE', cause);
  }
}

/** Saba answered 401: the agent's token expired or was revoked between our check and Saba's. */
export class BulkSmsSessionNotRecognizedException extends DomainException {
  constructor(cause?: unknown) {
    super('BULK_SMS_SESSION_NOT_RECOGNIZED', cause);
  }
}

export class BulkSmsForbiddenException extends DomainException {
  constructor(cause?: unknown) {
    super('BULK_SMS_FORBIDDEN', cause);
  }
}

export class BulkSmsCampaignNotFoundException extends DomainException {
  constructor(cause?: unknown) {
    super('BULK_SMS_CAMPAIGN_NOT_FOUND', cause);
  }
}

/** Saba validates again what this API already did: its rule is the one that counts. */
export class BulkSmsRejectedException extends DomainException {
  constructor(cause?: unknown) {
    super('BULK_SMS_REJECTED', cause);
  }
}

export class BulkSmsWithoutRecipientsException extends DomainException {
  constructor(cause?: unknown) {
    super('BULK_SMS_WITHOUT_RECIPIENTS', cause);
  }
}

/** Saba did not confirm the start: the campaign may be going out anyway. */
export class BulkSmsStartUnconfirmedException extends DomainException {
  constructor(cause?: unknown) {
    super('BULK_SMS_START_UNCONFIRMED', cause);
  }
}
