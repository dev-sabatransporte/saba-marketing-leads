import Anthropic from '@anthropic-ai/sdk';
import { Inject, Injectable } from '@nestjs/common';
import { z } from 'zod';
import type {
  AssistantModelPort,
  ModelReply,
  ProductSearch,
} from '../../application/ports/out/AssistantModelPort';
import { ModelUnavailableError } from '../../domain/AssistantErrors';
import type { ModelTurn } from '../../domain/conversation';
import type { FixedReply } from '../../domain/fixedReplies';
import { MODEL_HANDOFF_REASONS } from '../../domain/handoff';
import { ASSISTANT_TOKENS } from '../../tokens';
import type { AssistantConfig } from '../assistantConfig';

// A WhatsApp reply is short; the full cap only stops a runaway answer.
const MAX_TOKENS = 1024;
// Thinking shares the cap with the text; turning it off hurt the decisions.
// See "Respuestas simples" in docs/whatsapp_assistant.md.
const SIMPLE_MAX_TOKENS = 800;
const TIMEOUT_MS = 30_000;

const SEARCH_PRODUCTS = {
  name: 'search_products',
  description:
    'Busca productos activos de Saba por nombre, modelo, marca o categoría (sin importar tildes ni plurales). Devuelve hasta 10, cada uno con name, model, brand, categories e in_stock. Nunca devuelve precios.',
  input_schema: {
    type: 'object' as const,
    properties: {
      query: {
        type: 'string',
        description:
          'Nombre, modelo, marca o categoría, p. ej. "bera sbr 150" o "scooter".',
      },
    },
    required: ['query'],
    additionalProperties: false,
  },
  strict: true,
};

// `pricing` stays a transfer reason for the model, but code answers it.
const TRANSFER_REASONS = [...MODEL_HANDOFF_REASONS, 'pricing'] as const;

const TRANSFER_TO_HUMAN = {
  name: 'transfer_to_human',
  description:
    'Pasa la conversación a un asesor de Saba. Úsala en vez de responder cuando el cliente pide hablar con una persona, pregunta algo fuera de productos, sedes y horarios, cuando un producto no aparece o no tiene stock, o cuando el dato no está en tus instrucciones ni en lo que devolvió search_products. Con pricing (pregunta por precios, montos o financiamiento) no se traspasa: el sistema le dice dónde ver los precios y sigues atendiendo.',
  input_schema: {
    type: 'object' as const,
    properties: {
      reason: { type: 'string', enum: [...TRANSFER_REASONS] },
      product: {
        type: 'string',
        description:
          'Con out_of_stock: el nombre exacto (name) del producto sin stock. Con pricing: el nombre exacto (name) de la única moto por cuyo precio pregunta, si la encontraste. Siempre tal como lo devolvió search_products.',
      },
    },
    required: ['reason'],
    additionalProperties: false,
  },
  strict: true,
};

const NO_INPUT = {
  type: 'object' as const,
  properties: {},
  additionalProperties: false,
};

const GREETING_ONLY = {
  name: 'greeting_only',
  description:
    'Los mensajes del cliente son solo un saludo o una presentación, o piden información o ayuda sin nombrar un tema (una moto, una marca, una sede, un horario o precios). El sistema le responde con una bienvenida con opciones: no escribas nada.',
  input_schema: NO_INPUT,
  strict: true,
};

const CLOSING = {
  name: 'closing',
  description:
    'Los mensajes del cliente son solo un agradecimiento o una despedida ("gracias", "ok", "listo"), sin ninguna pregunta. El sistema le responde con un texto fijo: no escribas nada.',
  input_schema: NO_INPUT,
  strict: true,
};

const SHOW_CATALOG = {
  name: 'show_catalog',
  description:
    'El cliente pide motos en general, sin nombrar una marca, un modelo ni una categoría ("¿qué motos tienen?", "quiero una moto", "¿qué marcas manejan?"). El sistema le muestra la lista de marcas con stock: no escribas nada.',
  input_schema: NO_INPUT,
  strict: true,
};

const SHOW_BRAND = {
  name: 'show_brand',
  description:
    'El cliente nombra solo una marca de motos, sin un modelo ni una categoría ("más información de las Bera", "¿tienen motos Vento?"). El sistema le muestra las motos con stock de esa marca: no escribas nada.',
  input_schema: {
    type: 'object' as const,
    properties: {
      brand: {
        type: 'string',
        description: 'La marca tal como la nombró el cliente, p. ej. "Bera".',
      },
    },
    required: ['brand'],
    additionalProperties: false,
  },
  strict: true,
};

const NOT_A_MOTORCYCLE = {
  name: 'not_a_motorcycle',
  description:
    'El cliente pide un producto que no es una moto (cascos, repuestos, accesorios, un carro). El sistema le dice que solo vendemos motos y le ofrece ver las marcas: no escribas nada.',
  input_schema: NO_INPUT,
  strict: true,
};

const FIXED_REPLY_TOOLS = new Map<string, FixedReply>([
  [GREETING_ONLY.name, 'greeting'],
  [CLOSING.name, 'closing'],
]);

const transferInputSchema = z.object({
  reason: z.enum(TRANSFER_REASONS),
  product: z.string().trim().min(1).optional().catch(undefined),
});
const searchInputSchema = z.object({ query: z.string().trim().min(1) });
const brandInputSchema = z.object({ brand: z.string().trim().min(1) });

/** Each search goes back as the model's call followed by Saba's result. */
function toSearchMessages(
  searches: ProductSearch[]
): Anthropic.Beta.BetaMessageParam[] {
  return searches.flatMap(({ callId, query, products }) => [
    {
      role: 'assistant' as const,
      content: [
        {
          type: 'tool_use' as const,
          id: callId,
          name: SEARCH_PRODUCTS.name,
          input: { query },
        },
      ],
    },
    {
      role: 'user' as const,
      content: [
        {
          type: 'tool_result' as const,
          tool_use_id: callId,
          content: JSON.stringify({
            products: products.map((p) => ({
              name: p.name,
              model: p.model,
              brand: p.brand,
              categories: p.categories,
              in_stock: p.inStock,
            })),
          }),
        },
      ],
    },
  ]);
}

@Injectable()
export class AnthropicAssistantModel implements AssistantModelPort {
  private readonly client: Anthropic | null;

  constructor(
    @Inject(ASSISTANT_TOKENS.Config)
    private readonly config: Pick<AssistantConfig, 'anthropicApiKey' | 'model'>
  ) {
    this.client = config.anthropicApiKey
      ? new Anthropic({
          apiKey: config.anthropicApiKey,
          timeout: TIMEOUT_MS,
          maxRetries: 1,
          // Resolved on every call, so tests can stub the global fetch.
          fetch: (input, init) => globalThis.fetch(input, init),
        })
      : null;
  }

  async reply({
    instructions,
    turns,
    searches,
    simpleReplies,
  }: {
    instructions: string;
    turns: ModelTurn[];
    searches: ProductSearch[];
    simpleReplies: boolean;
  }): Promise<ModelReply> {
    if (!this.client) {
      throw new ModelUnavailableError(
        'not_configured',
        'falta ASSISTANT_ANTHROPIC_API_KEY'
      );
    }

    let response: Anthropic.Beta.BetaMessage;
    try {
      response = await this.client.beta.messages.create({
        model: this.config.model,
        max_tokens: simpleReplies ? SIMPLE_MAX_TOKENS : MAX_TOKENS,
        // A refusal is retried on Anthropic's recommended model in the same call.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        // Stable prefix (tools + rules + stores), cached between turns.
        system: [
          {
            type: 'text',
            text: instructions,
            cache_control: { type: 'ephemeral' },
          },
        ],
        tools: [
          SEARCH_PRODUCTS,
          TRANSFER_TO_HUMAN,
          GREETING_ONLY,
          CLOSING,
          SHOW_CATALOG,
          SHOW_BRAND,
          NOT_A_MOTORCYCLE,
        ],
        // Forcing a tool is a 400 on this model family: the model decides.
        // One call at a time keeps each search paired with its result.
        tool_choice: { type: 'auto', disable_parallel_tool_use: true },
        messages: [
          ...turns.map((t) => ({ role: t.role, content: t.content })),
          ...toSearchMessages(searches),
        ],
        output_config: { effort: 'low' },
      });
    } catch (error: unknown) {
      const detail =
        error instanceof Anthropic.APIError
          ? `Anthropic ${error.status ?? 'sin estado'}: ${error.message}`
          : error instanceof Error
            ? error.message
            : String(error);
      throw new ModelUnavailableError('api_error', detail);
    }

    const billed = {
      model: response.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
    };
    if (response.stop_reason === 'refusal') {
      throw new ModelUnavailableError(
        'refusal',
        'el modelo se negó a responder',
        billed
      );
    }
    // A cut-off answer reads as broken, and a cut-off tool call is incomplete.
    if (response.stop_reason === 'max_tokens') {
      throw new ModelUnavailableError(
        'truncated',
        'el modelo llegó al tope de salida',
        billed
      );
    }

    const transfer = response.content.find(
      (block) =>
        block.type === 'tool_use' && block.name === TRANSFER_TO_HUMAN.name
    );
    if (transfer?.type === 'tool_use') {
      const input = transferInputSchema.safeParse(transfer.input);
      if (!input.success) {
        throw new ModelUnavailableError(
          'invalid_tool_input',
          'transfer_to_human con un motivo desconocido',
          billed
        );
      }
      const { reason, product } = input.data;
      if (reason === 'pricing') {
        return product
          ? { kind: 'fixed', reply: 'pricing', product, ...billed }
          : { kind: 'fixed', reply: 'pricing', ...billed };
      }
      // A stock handoff looks for similar motos: other reasons need no name.
      return reason === 'out_of_stock' && product
        ? { kind: 'handoff', reason, product, ...billed }
        : { kind: 'handoff', reason, ...billed };
    }

    const fixed = response.content.find(
      (block) => block.type === 'tool_use' && FIXED_REPLY_TOOLS.has(block.name)
    );
    const fixedReply =
      fixed?.type === 'tool_use' ? FIXED_REPLY_TOOLS.get(fixed.name) : null;
    if (fixedReply) return { kind: 'fixed', reply: fixedReply, ...billed };

    const catalog = response.content.some(
      (block) => block.type === 'tool_use' && block.name === SHOW_CATALOG.name
    );
    if (catalog) return { kind: 'show_catalog', ...billed };

    const notAMotorcycle = response.content.some(
      (block) =>
        block.type === 'tool_use' && block.name === NOT_A_MOTORCYCLE.name
    );
    if (notAMotorcycle) return { kind: 'not_a_motorcycle', ...billed };

    const brand = response.content.find(
      (block) => block.type === 'tool_use' && block.name === SHOW_BRAND.name
    );
    if (brand?.type === 'tool_use') {
      const input = brandInputSchema.safeParse(brand.input);
      if (!input.success) {
        throw new ModelUnavailableError(
          'invalid_tool_input',
          'show_brand sin marca',
          billed
        );
      }
      return { kind: 'show_brand', brand: input.data.brand, ...billed };
    }

    const search = response.content.find(
      (block) =>
        block.type === 'tool_use' && block.name === SEARCH_PRODUCTS.name
    );
    if (search?.type === 'tool_use') {
      const input = searchInputSchema.safeParse(search.input);
      if (!input.success) {
        throw new ModelUnavailableError(
          'invalid_tool_input',
          'search_products sin texto a buscar',
          billed
        );
      }
      return {
        kind: 'search_products',
        callId: search.id,
        query: input.data.query,
        ...billed,
      };
    }

    const text = response.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('')
      .trim();
    if (!text) {
      throw new ModelUnavailableError(
        'empty',
        'el modelo no devolvió texto',
        billed
      );
    }
    return { kind: 'answer', text, ...billed };
  }
}
