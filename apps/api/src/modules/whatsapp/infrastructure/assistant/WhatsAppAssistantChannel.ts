import { Inject, Injectable } from '@nestjs/common';
import type {
  AssistantChannelPort,
  AssistantChat,
  InteractiveSendResult,
} from '../../application/ports/in/AssistantChannelPort';
import type { ReplyToConversationPort } from '../../application/ports/in/ReplyToConversationPort';
import type { SendTypingIndicatorPort } from '../../application/ports/in/SendTypingIndicatorPort';
import type { ChatsRepositoryPort } from '../../application/ports/out/ChatsRepositoryPort';
import type { ClockPort } from '../../application/ports/out/ClockPort';
import type { ChatMessage } from '../../domain/Chats';
import { SendRejectedException } from '../../domain/exceptions/whatsappExceptions';
import type { InteractiveMessage } from '../../domain/interactive';
import { WHATSAPP_TOKENS } from '../../tokens';

/** The port `whatsapp` exports to the `assistant` module. */
@Injectable()
export class WhatsAppAssistantChannel implements AssistantChannelPort {
  constructor(
    @Inject(WHATSAPP_TOKENS.ChatsRepository)
    private readonly chats: ChatsRepositoryPort,
    @Inject(WHATSAPP_TOKENS.ReplyToConversation)
    private readonly reply: ReplyToConversationPort,
    @Inject(WHATSAPP_TOKENS.SendTypingIndicator)
    private readonly typing: SendTypingIndicatorPort,
    @Inject(WHATSAPP_TOKENS.Clock) private readonly clock: ClockPort
  ) {}

  async read(
    conversationId: string,
    historyLimit: number
  ): Promise<AssistantChat | null> {
    const conversation = await this.chats.getConversation(conversationId);
    if (!conversation) return null;
    return {
      waId: conversation.contact.waId,
      lastInboundAt: conversation.lastInboundAt,
      handoffRequestedAt: conversation.handoffRequestedAt,
      assigned: conversation.assignedTo !== null,
      personReplied: await this.chats.personRepliedSinceOpened(conversationId),
      assistantRepliedSinceOpened:
        await this.chats.assistantRepliedSinceOpened(conversationId),
      openedAt: conversation.openedAt,
      assistantPaused: conversation.assistantPausedAt !== null,
      // No chat gets linked yet (`saba_profile_id` is for a future manual
      // link), and Saba has no service-key lookup of a customer's name.
      customer: {
        sabaFullName: null,
        profileName: conversation.contact.profileName,
      },
      messages: await this.chats.listMessages(conversationId, historyLimit),
    };
  }

  sendAsAssistant(conversationId: string, body: string): Promise<ChatMessage> {
    return this.reply.sendAsAssistant(conversationId, body);
  }

  async sendInteractiveAsAssistant(
    conversationId: string,
    message: InteractiveMessage
  ): Promise<InteractiveSendResult> {
    try {
      const sent = await this.reply.sendInteractiveAsAssistant(
        conversationId,
        message
      );
      return { status: 'sent', id: sent.id };
    } catch (error: unknown) {
      // Only Meta refusing the message: a closed window, a timeout or a bad
      // token would fail the plain text too.
      if (!(error instanceof SendRejectedException)) throw error;
      const { cause } = error;
      return {
        status: 'rejected',
        detail: cause instanceof Error ? cause.message : error.message,
      };
    }
  }

  requestHandoff(conversationId: string, reason: string): Promise<void> {
    return this.chats.requestHandoff(conversationId, reason, this.clock.now());
  }

  showTyping(conversationId: string): Promise<void> {
    return this.typing.execute(conversationId);
  }
}
