import type { ChatMessage } from '../../../domain/Chats';
import type { InteractiveMessage } from '../../../domain/interactive';

export interface AssistantChat {
  /** `null` with a username-only contact: there is no one to send to. */
  waId: string | null;
  lastInboundAt: Date | null;
  /** Set while the chat waits for a person: the assistant stays silent. */
  handoffRequestedAt: Date | null;
  /** Someone took the chat. */
  assigned: boolean;
  /** A person wrote from the panel or the phone since the chat was (re)opened. */
  personReplied: boolean;
  /** The assistant answered since the chat was (re)opened, so it introduced itself already. */
  assistantRepliedSinceOpened: boolean;
  /** When the customer opened or last reopened the chat. */
  openedAt: Date;
  /** A person paused the assistant in this chat. */
  assistantPaused: boolean;
  /** Raw: the assistant decides whether a name is fit to greet with. */
  customer: {
    /** `fullName` of the linked Saba customer; `null` while chats are not linked. */
    sabaFullName: string | null;
    profileName: string | null;
  };
  /** The most recent ones, in chronological order. */
  messages: ChatMessage[];
}

export type InteractiveSendResult =
  | { status: 'sent'; id: string }
  | { status: 'rejected'; detail: string };

/**
 * The only thing the `assistant` module sees of WhatsApp: read a chat and send
 * in it as the assistant, showing it is typing meanwhile. It never touches the tables of this module.
 */
export interface AssistantChannelPort {
  /** `null` if the conversation does not exist. */
  read(
    conversationId: string,
    historyLimit: number
  ): Promise<AssistantChat | null>;
  /** Throws like a panel reply: `WindowClosedException`, `ContactWithoutPhoneException`, Meta errors. */
  sendAsAssistant(conversationId: string, body: string): Promise<ChatMessage>;
  /**
   * Buttons or a list, with the same rules as `sendAsAssistant`. When Meta
   * rejects the message itself it returns `rejected` instead of throwing, so
   * the assistant can send the text alone; any other failure throws.
   */
  sendInteractiveAsAssistant(
    conversationId: string,
    message: InteractiveMessage
  ): Promise<InteractiveSendResult>;
  /** Marks the chat "Necesita asesor", without assigning it to anyone. */
  requestHandoff(conversationId: string, reason: string): Promise<void>;
  /** "Escribiendo…" on the customer's last message; never throws for Meta. */
  showTyping(conversationId: string): Promise<void>;
}
