import type { ConversationCounts } from '../../../domain/Chats';

export interface CountConversationsPort {
  execute(): Promise<ConversationCounts>;
}
