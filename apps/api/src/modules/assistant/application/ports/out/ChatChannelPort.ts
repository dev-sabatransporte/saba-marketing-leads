import type { ChatLine } from '../../../domain/conversation';
import type { CustomerNameSources } from '../../../domain/customerName';
import type { HandoffReason } from '../../../domain/handoff';

export interface ChannelChat {
  /** `null` with a username-only contact: there is no one to send to. */
  waId: string | null;
  lastInboundAt: Date | null;
  /** Set while the chat waits for a person: the assistant stays silent. */
  handoffRequestedAt: Date | null;
  /** Someone took the chat. */
  assigned: boolean;
  /** A person wrote from the panel or the phone since the chat was (re)opened. */
  personReplied: boolean;
  /** The assistant answered since the chat was (re)opened: it introduced itself already. */
  assistantRepliedSinceOpened: boolean;
  /** When the customer opened or last reopened the chat. */
  openedAt: Date;
  /** A person paused the assistant in this chat until it is resolved. */
  assistantPaused: boolean;
  /** Where the customer's name may come from; only the introduction uses it. */
  customer: CustomerNameSources;
  /** The most recent ones, in chronological order. */
  messages: ChatLine[];
}

export interface InteractiveButton {
  id: string;
  title: string;
}

/** A message the customer answers by tapping: reply buttons or a list. */
export type InteractiveMessage =
  | { kind: 'buttons'; body: string; buttons: readonly InteractiveButton[] }
  | {
      kind: 'list';
      body: string;
      button: string;
      sections: {
        title?: string;
        rows: { id: string; title: string; description?: string }[];
      }[];
    };

/**
 * `rejected`: WhatsApp refused the message itself (e.g. buttons it does not
 * accept for this contact), so the same text may still go out without them.
 * Any other failure throws, like `sendAsAssistant`.
 */
export type InteractiveSendResult =
  | { status: 'sent'; id: string }
  | { status: 'rejected'; detail: string };

/**
 * WhatsApp as the assistant needs it. The `whatsapp` module owns the chats
 * and fulfils this with the port it exports (`WHATSAPP_TOKENS.AssistantChannel`).
 */
export interface ChatChannelPort {
  read(
    conversationId: string,
    historyLimit: number
  ): Promise<ChannelChat | null>;
  /** Saved with source `assistant`. Throws if WhatsApp rejects it. */
  sendAsAssistant(
    conversationId: string,
    body: string
  ): Promise<{ id: string }>;
  /** Like `sendAsAssistant`, with buttons or a list. Throws if WhatsApp rejects it. Same method as the `whatsapp` channel: it is wired with `useExisting`. */
  sendInteractiveAsAssistant(
    conversationId: string,
    message: InteractiveMessage
  ): Promise<InteractiveSendResult>;
  /** Marks the chat "Necesita asesor", without assigning it to anyone. */
  requestHandoff(conversationId: string, reason: HandoffReason): Promise<void>;
  /** "Escribiendo…" while the reply is generated; never throws for Meta. */
  showTyping(conversationId: string): Promise<void>;
}
