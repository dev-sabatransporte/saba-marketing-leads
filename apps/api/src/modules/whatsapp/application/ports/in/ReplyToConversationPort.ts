import type { ChatMessage } from '../../../domain/Chats';
import type { InteractiveMessage } from '../../../domain/interactive';

export interface ReplyToConversationPort {
  execute(input: {
    conversationId: string;
    body: string;
    sentBy: string;
  }): Promise<ChatMessage>;
  /** Same rules, without a person behind it: source `assistant`, `sent_by` NULL. */
  sendAsAssistant(conversationId: string, body: string): Promise<ChatMessage>;
  /**
   * Buttons or a list, as the assistant. Throws `InvalidInteractiveMessageError`
   * before saving anything if it breaks WhatsApp's limits.
   */
  sendInteractiveAsAssistant(
    conversationId: string,
    message: InteractiveMessage
  ): Promise<ChatMessage>;
}
