// One emoji with the invisible characters that join or style it (👍🏽, ❤️, 👨‍👩‍👧).
const EMOJI =
  /(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u{FE0F}|\u{200D})+/gu;
// The spaces before it go too, never a line break: a list must keep its lines.
const EMOJI_WITH_SPACES = new RegExp(`[ \\t]*${EMOJI.source}`, 'gu');

function tidy(text: string): string {
  return text.replace(/^[ \t]+/gm, '').trim();
}

export function emojiCount(text: string): number {
  return text.match(EMOJI)?.length ?? 0;
}

/** Every emoji goes: for words sent next to an emoji the code adds (🤖, 📍). */
export function withoutEmoji(text: string): string {
  return tidy(text.replace(EMOJI_WITH_SPACES, ''));
}

/** The first emoji stays; the model may add one, never a handful. */
export function withOneEmoji(text: string): string {
  let kept = false;
  return tidy(
    text.replace(EMOJI_WITH_SPACES, (match) => {
      if (kept) return '';
      kept = true;
      return match;
    })
  );
}
