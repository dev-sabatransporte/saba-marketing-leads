import { Inject, Injectable } from '@nestjs/common';
import type { ConversationCounts } from '../../domain/Chats';
import { WHATSAPP_TOKENS } from '../../tokens';
import type { CountConversationsPort } from '../ports/in/CountConversationsPort';
import type { ChatsRepositoryPort } from '../ports/out/ChatsRepositoryPort';

@Injectable()
export class CountConversationsUseCase implements CountConversationsPort {
  constructor(
    @Inject(WHATSAPP_TOKENS.ChatsRepository)
    private readonly chats: ChatsRepositoryPort
  ) {}

  async execute(): Promise<ConversationCounts> {
    return this.chats.countConversations();
  }
}
