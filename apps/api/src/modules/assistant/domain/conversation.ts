import { withoutIntroduction } from './fixedReplies';
import { isHandoffNotice } from './handoff';

const WINDOW_MS = 24 * 60 * 60 * 1000;

// A 👍 on a reply or a WhatsApp notice is not something to answer or hand over.
const NOT_FOR_THE_ASSISTANT = new Set(['reaction', 'system']);

export function isForTheAssistant(type: string): boolean {
  return !NOT_FOR_THE_ASSISTANT.has(type);
}

/** A chat message as the assistant sees it. */
export interface ChatLine {
  id: string;
  source: 'customer' | 'system' | 'phone' | 'history' | 'assistant';
  type: string;
  body: string | null;
  /** Outbound delivery status; `null` for the customer's messages. */
  status: string | null;
  /** Buttons or list rows offered with an outbound message (type `interactive`). */
  options?: string[] | null;
  /** The id of the button or list row the customer tapped (type `interactive`). */
  replyId?: string | null;
}

/**
 * What the model reads of a line: an assistant message with buttons says
 * which, and goes without the introduction, which may carry the customer's name.
 */
function contentOf({ body, options, source }: ChatLine): string {
  const text =
    source === 'assistant' ? withoutIntroduction(body ?? '') : (body ?? '');
  return options?.length ? `${text}\n(Opciones: ${options.join(', ')})` : text;
}

/** A customer's tap on a button or list row: it reads as the option's title. */
export function isTap({ type, source, replyId }: ChatLine): boolean {
  return type === 'interactive' && source === 'customer' && !!replyId;
}

/** Text, the assistant's own message with buttons, or a customer's tap. */
function isReadable(line: ChatLine): boolean {
  return (
    line.type === 'text' ||
    (line.type === 'interactive' && line.source === 'assistant') ||
    isTap(line)
  );
}

export interface ModelTurn {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * The history the model reads: the customer's text and the assistant's own
 * replies. Messages from people in the panel are left out (when a person
 * takes the chat the assistant goes silent anyway), and so is anything that is
 * not text, nor a reply that never reached the customer. The API needs
 * alternating roles starting with the customer, so
 * consecutive lines are joined. It starts after the last handoff notice:
 * what came before was for a person, and reading it would make the model
 * hand the chat over again. Empty when the customer has nothing pending.
 *
 * The batch being answered (`batchIds`) goes last: a message the customer
 * sent while the previous reply was being written sorts before that reply,
 * but the reply never saw it.
 */
export function toModelTurns(
  lines: ChatLine[],
  batchIds: string[] = []
): ModelTurn[] {
  const lastHandoff = lines.findLastIndex(
    (l) => l.source === 'assistant' && isHandoffNotice(l.body)
  );
  const recent = lines.slice(lastHandoff + 1);
  const inBatch = (l: ChatLine) => batchIds.includes(l.id);
  const ordered = [
    ...recent.filter((l) => !inBatch(l)),
    ...recent.filter(inBatch),
  ];
  const turns: ModelTurn[] = [];
  for (const line of ordered) {
    const { source, body, status } = line;
    if (!isReadable(line) || !body?.trim() || status === 'failed') continue;
    const content = contentOf(line);
    const role =
      source === 'customer'
        ? 'user'
        : source === 'assistant'
          ? 'assistant'
          : null;
    if (!role) continue;
    if (!turns.length && role === 'assistant') continue;
    const last = turns.at(-1);
    if (last?.role === role) last.content += `\n${content}`;
    else turns.push({ role, content });
  }
  return turns.at(-1)?.role === 'user' ? turns : [];
}

/**
 * The assistant never talks over the team: it stays silent while a person has
 * the chat (assigned, answered from the panel or the phone, paused) or while
 * it waits for one after a handoff. All of it clears when the chat is resolved.
 */
export function aPersonHasTheChat(chat: {
  assigned: boolean;
  personReplied: boolean;
  assistantPaused: boolean;
  handoffRequestedAt: Date | null;
}): boolean {
  return (
    chat.assigned ||
    chat.personReplied ||
    chat.assistantPaused ||
    chat.handoffRequestedAt !== null
  );
}

/** Meta only accepts free text for 24 h after the customer's last message. */
export function withinReplyWindow(
  lastInboundAt: Date | null,
  now: Date
): boolean {
  return (
    lastInboundAt !== null &&
    lastInboundAt.getTime() + WINDOW_MS > now.getTime()
  );
}
