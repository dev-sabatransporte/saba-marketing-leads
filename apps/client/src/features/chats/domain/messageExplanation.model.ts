import type {
  TAssistantFixedText,
  TAssistantHandoffReason,
  TAssistantWelcomeDecider,
} from '@repo/schemas';

export type HandoffReason = TAssistantHandoffReason;
export type FixedText = TAssistantFixedText;
export type WelcomeDecider = TAssistantWelcomeDecider;

/** A text the code wrote, in one of its variations. */
export interface FixedTextUsed {
  text: FixedText;
  variant: number;
  variantCount: number;
}

export interface ProductSearch {
  query: string;
  /** `null` if Saba did not answer the search. */
  resultCount: number | null;
}

/** What the assistant did to write a message: its searches and, if it handed over, why. */
export interface MessageExplanation {
  handoffReason: HandoffReason | null;
  searches: ProductSearch[];
  /** `null` when the model wrote the message. */
  fixedText: FixedTextUsed | null;
  /** For the welcome: whether the greetings list or the model chose it. */
  decidedBy: WelcomeDecider | null;
  /** WhatsApp rejected the buttons and the text went out without them. */
  fellBackToText: boolean;
}

const DECIDER_LABELS: Record<WelcomeDecider, string> = {
  list: 'La decidió la lista de saludos, sin preguntarle al modelo',
  model: 'La decidió el modelo',
};

export function deciderLabel(decidedBy: WelcomeDecider): string {
  return DECIDER_LABELS[decidedBy];
}

export const FELL_BACK_TO_TEXT_LABEL =
  'WhatsApp rechazó los botones: salió como texto con las opciones escritas';

const FIXED_TEXT_LABELS: Record<FixedText, string> = {
  greeting: 'Saludo',
  closing: 'Cierre',
  pricing: 'Precios',
  handoff_notice: 'Aviso de traspaso',
  out_of_stock_notice: 'Aviso de traspaso por falta de stock',
  welcome: 'Bienvenida',
  stores_list: 'Lista de sedes',
  brands_list: 'Lista de marcas',
  similar_motos: 'Parecidas sin stock',
  no_similar_motos: 'Sin stock y sin parecidas',
  no_similar_motos_no_advisor: 'Sin stock y sin parecidas (sin asesor)',
  not_found_clarification: 'Aclaración de moto no encontrada',
  not_a_motorcycle: 'No es una moto',
  store_not_found: 'Sede no encontrada',
};

/** "Texto fijo: Cierre, versión 2 de 3"; without the count if it has one version. */
export function fixedTextLabel({
  text,
  variant,
  variantCount,
}: FixedTextUsed): string {
  const name = FIXED_TEXT_LABELS[text];
  return variantCount > 1
    ? `Texto fijo: ${name}, versión ${variant} de ${variantCount}`
    : `Texto fijo: ${name}`;
}

// `limit_reached` keeps its Spanish code: the team already calls it that.
const HANDOFF_REASON_LABELS: Record<HandoffReason, string> = {
  out_of_scope: 'el tema no es de productos, sedes u horarios',
  customer_requested: 'el cliente pidió hablar con una persona',
  data_not_found: 'no encontró el dato',
  non_text: 'el cliente envió algo que no es texto',
  pricing: 'preguntó por precio o financiamiento',
  out_of_stock: 'el modelo no tiene stock',
  limit_reached:
    'limite_alcanzado (el cliente llegó al tope de respuestas del día)',
  error: 'falló algo técnico',
};

export function outcomeLabel(explanation: MessageExplanation): string {
  return explanation.handoffReason
    ? `Traspasó a un asesor: ${HANDOFF_REASON_LABELS[explanation.handoffReason]}`
    : 'Respondió al cliente';
}

export function resultsLabel(resultCount: number | null): string {
  if (resultCount === null) return 'Saba no respondió';
  return resultCount === 1 ? '1 resultado' : `${resultCount} resultados`;
}
