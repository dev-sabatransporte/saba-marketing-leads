/** A reply button: WhatsApp shows `title`; a tap comes back with `id`. */
export interface InteractiveButton {
  id: string;
  title: string;
}

export interface InteractiveListRow {
  id: string;
  title: string;
  description?: string;
}

/** `title` is required by Meta once a list has more than one section. */
export interface InteractiveListSection {
  title?: string;
  rows: readonly InteractiveListRow[];
}

/** A message the customer answers by tapping: up to 3 buttons, or a list of up to 10 rows. */
export type InteractiveMessage =
  | { kind: 'buttons'; body: string; buttons: readonly InteractiveButton[] }
  | {
      kind: 'list';
      body: string;
      /** Opens the list. */
      button: string;
      sections: readonly InteractiveListSection[];
    };

// Meta's limits: past them it rejects the whole message.
const MAX_BODY = 1024;
const MAX_BUTTONS = 3;
const MAX_BUTTON_TITLE = 20;
const MAX_ROWS = 10;
const MAX_ROW_TITLE = 24;
const MAX_ROW_DESCRIPTION = 72;
const MAX_SECTION_TITLE = 24;
const MAX_ID = 200;

function tooLong(text: string, max: number): boolean {
  return [...text].length > max;
}

function optionProblem(
  { id, title }: { id: string; title: string },
  maxTitle: number
): string | null {
  if (!id.trim() || tooLong(id, MAX_ID)) return `id inválido: "${id}"`;
  if (!title.trim() || tooLong(title, maxTitle)) {
    return `título vacío o de más de ${maxTitle} caracteres: "${title}"`;
  }
  return null;
}

/** Why WhatsApp would reject it, or `null`: checked before saving anything. */
export function interactiveProblem(message: InteractiveMessage): string | null {
  if (!message.body.trim() || tooLong(message.body, MAX_BODY)) {
    return `el texto debe tener entre 1 y ${MAX_BODY} caracteres`;
  }
  const ids =
    message.kind === 'buttons'
      ? message.buttons.map(({ id }) => id)
      : message.sections.flatMap(({ rows }) => rows.map(({ id }) => id));
  if (new Set(ids).size !== ids.length) return 'hay ids repetidos';

  if (message.kind === 'buttons') {
    if (!message.buttons.length || message.buttons.length > MAX_BUTTONS) {
      return `debe tener entre 1 y ${MAX_BUTTONS} botones`;
    }
    for (const button of message.buttons) {
      const problem = optionProblem(button, MAX_BUTTON_TITLE);
      if (problem) return problem;
    }
    return null;
  }

  if (!message.button.trim() || tooLong(message.button, MAX_BUTTON_TITLE)) {
    return `el botón de la lista debe tener entre 1 y ${MAX_BUTTON_TITLE} caracteres`;
  }
  if (!ids.length || ids.length > MAX_ROWS) {
    return `la lista debe tener entre 1 y ${MAX_ROWS} filas`;
  }
  for (const section of message.sections) {
    if (!section.rows.length) return 'hay una sección sin filas';
    const title = section.title ?? '';
    if (
      (message.sections.length > 1 && !title.trim()) ||
      tooLong(title, MAX_SECTION_TITLE)
    ) {
      return `cada sección necesita un título de hasta ${MAX_SECTION_TITLE} caracteres`;
    }
    for (const row of section.rows) {
      const problem = optionProblem(row, MAX_ROW_TITLE);
      if (problem) return problem;
      if (row.description && tooLong(row.description, MAX_ROW_DESCRIPTION)) {
        return `descripción de más de ${MAX_ROW_DESCRIPTION} caracteres`;
      }
    }
  }
  return null;
}

/** What the customer can tap, in order: the panel shows it under the text. */
export function optionTitles(message: InteractiveMessage): string[] {
  return message.kind === 'buttons'
    ? message.buttons.map(({ title }) => title)
    : message.sections.flatMap(({ rows }) => rows.map(({ title }) => title));
}

/** A message the code built outside WhatsApp's limits: a bug, never the customer's fault. */
export class InvalidInteractiveMessageError extends Error {
  constructor(readonly problem: string) {
    super(`mensaje con opciones inválido: ${problem}`);
  }
}
