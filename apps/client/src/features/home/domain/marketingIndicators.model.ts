/** The inbox at a glance, counted with the same criteria the list uses. */
export interface InboxCounts {
  open: number;
  /** Chats marked "Necesita asesor". */
  needsAgent: number;
}

/** The assistant over the last 7 days: only what fits on Home. */
export interface AssistantWeek {
  conversations: number;
  resolvedWithoutPerson: number;
}
