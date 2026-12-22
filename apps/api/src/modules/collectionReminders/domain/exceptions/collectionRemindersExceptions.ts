import { DomainException } from '../../../../infrastructure/errors/DomainException';

export class RemindersUnavailableException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_UNAVAILABLE', cause);
  }
}

/** Saba answered 401: the agent's token expired or was revoked between our check and Saba's. */
export class RemindersSessionNotRecognizedException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_SESSION_NOT_RECOGNIZED', cause);
  }
}

export class RemindersForbiddenException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_FORBIDDEN', cause);
  }
}

export class ReminderChannelDisabledException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_CHANNEL_DISABLED', cause);
  }
}

export class ReminderStageNotFoundException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_STAGE_NOT_FOUND', cause);
  }
}

/** Saba validates again what this API already did: its rule is the one that counts. */
export class ReminderChangeRejectedException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_CHANGE_REJECTED', cause);
  }
}

export class ReminderTestNotSentException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_TEST_NOT_SENT', cause);
  }
}

/** A push test goes to the agent's own devices, and Saba has none of theirs. */
export class ReminderTestNoDevicesException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_NO_DEVICES', cause);
  }
}

/** Saba took too long: the test may have gone out anyway. */
export class ReminderTestUnconfirmedException extends DomainException {
  constructor(cause?: unknown) {
    super('COLLECTION_REMINDERS_TEST_UNCONFIRMED', cause);
  }
}
