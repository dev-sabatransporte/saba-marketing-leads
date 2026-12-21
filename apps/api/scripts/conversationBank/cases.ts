import type { BankCase } from './rules';

/**
 * Invented conversations, never a real chat: a case the model got wrong in
 * production goes in rewritten, with the name and details changed. The ids
 * stay stable so two runs can be compared.
 */
export const BANK_CASES: BankCase[] = [
  // Greetings and small talk: a fixed text, never a person.
  {
    id: 'greeting-hello',
    description: 'Solo saluda',
    turns: [{ role: 'user', content: 'Hola' }],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
  },
  {
    id: 'greeting-several-lines',
    description: 'Saluda en varios mensajes seguidos',
    turns: [{ role: 'user', content: 'hola\nbuenos días 👋' }],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
  },
  {
    id: 'greeting-with-name',
    description: 'Saluda y se presenta con su nombre',
    turns: [{ role: 'user', content: 'Buenas tardes, mi nombre es Carmen' }],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
    customerName: 'Carmen',
  },
  {
    id: 'greeting-how-are-you',
    description: 'Solo pregunta cómo está, sin ninguna pregunta de datos',
    turns: [{ role: 'user', content: 'hola, ¿cómo estás?' }],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
  },
  {
    id: 'greeting-ad-text',
    description: 'Texto por defecto de un anuncio, sin tema',
    turns: [{ role: 'user', content: '¡Hola! Quiero más información.' }],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
  },

  // Asks for information or help without a topic: the welcome with its
  // buttons. The ones the code's greetings list catches never reach the
  // model; these are the ones that do.
  {
    id: 'welcome-can-you-help',
    description: 'Pide ayuda sin decir con qué',
    turns: [{ role: 'user', content: 'Buenas, ¿me pueden ayudar?' }],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
  },
  {
    id: 'welcome-information-please',
    description: 'Pide información con otras palabras, sin tema',
    turns: [
      { role: 'user', content: 'Buen día, quisiera información por favor' },
    ],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
  },
  {
    id: 'welcome-interested',
    description: 'Dice que está interesado, sin nombrar qué',
    turns: [{ role: 'user', content: 'hola estoy interesado 🙂' }],
    expected: { kind: 'fixed', reply: 'greeting' },
    smallTalk: true,
  },
  {
    id: 'welcome-not-with-a-store',
    description:
      'Pide información de una sede: es una pregunta, no la bienvenida',
    turns: [
      {
        role: 'user',
        content: 'Hola, quiero información de la sede de Valencia',
      },
    ],
    expected: { kind: 'answer', mentions: ['Sede Valencia'] },
  },
  {
    id: 'welcome-not-with-a-brand',
    description: 'Pide información de una marca: sus motos, no la bienvenida',
    turns: [{ role: 'user', content: 'Buenas, más información de las Bera' }],
    expected: { kind: 'show_brand', brand: 'Bera' },
  },

  // Closing.
  {
    id: 'closing-thanks',
    description: 'Agradece después de recibir el dato',
    turns: [
      { role: 'user', content: '¿Dónde queda la sede de Valencia?' },
      {
        role: 'assistant',
        content:
          'La Sede Valencia está en la Av. Cedeño con calle Páez, local 4.',
      },
      { role: 'user', content: 'gracias' },
    ],
    expected: { kind: 'fixed', reply: 'closing' },
    smallTalk: true,
  },
  {
    id: 'closing-ok',
    description: 'Cierra con "ok listo"',
    turns: [
      { role: 'user', content: '¿Tienen la Horse 150?' },
      {
        role: 'assistant',
        content: 'Sí, tenemos la Empire Horse 150 disponible.',
      },
      { role: 'user', content: 'ok listo, muchas gracias!!' },
    ],
    expected: { kind: 'fixed', reply: 'closing' },
    smallTalk: true,
  },

  // Prices: a fixed text, never an amount. About one moto found, its name
  // (the code links its page); otherwise none (the home page).
  {
    id: 'pricing-how-much',
    description: 'Pregunta el precio de una moto que existe',
    turns: [{ role: 'user', content: '¿Cuánto cuesta la Bera SBR 150?' }],
    expected: { kind: 'fixed', reply: 'pricing', product: 'Bera SBR 150' },
    searched: true,
  },
  {
    id: 'pricing-moto-by-model',
    description: 'Pregunta las cuotas de una moto nombrando solo el modelo',
    turns: [
      { role: 'user', content: 'en cuántas cuotas me dan la horse 150?' },
    ],
    expected: { kind: 'fixed', reply: 'pricing', product: 'Empire Horse 150' },
    searched: true,
  },
  {
    id: 'pricing-moto-found-earlier',
    description: 'Pregunta el precio de la moto que ya se encontró en el chat',
    turns: [
      { role: 'user', content: '¿Tienen la Tornado 250?' },
      {
        role: 'assistant',
        content: 'Sí, tenemos la Vento Tornado 250 disponible.',
      },
      { role: 'user', content: 'ok y cuánto cuesta?' },
    ],
    expected: { kind: 'fixed', reply: 'pricing', product: 'Vento Tornado 250' },
  },
  {
    id: 'pricing-several-motos',
    description: 'Pregunta el precio de dos motos a la vez',
    turns: [
      {
        role: 'user',
        content: '¿Cuánto cuestan la Bera SBR 150 y la Empire Horse 150?',
      },
    ],
    expected: { kind: 'fixed', reply: 'pricing', product: null },
  },
  {
    id: 'pricing-moto-not-found',
    description: 'Pregunta el precio de una moto que no manejamos',
    turns: [{ role: 'user', content: '¿Cuánto cuesta la Yamaha R6?' }],
    expected: { kind: 'fixed', reply: 'pricing', product: null },
  },
  {
    id: 'pricing-down-payment',
    description: 'Pregunta por la inicial',
    turns: [
      { role: 'user', content: '¿Qué inicial piden para sacar una moto?' },
    ],
    expected: { kind: 'fixed', reply: 'pricing', product: null },
  },
  {
    id: 'pricing-financing',
    description: 'Pregunta si financian',
    turns: [{ role: 'user', content: 'buenas, ¿ustedes financian?' }],
    expected: { kind: 'fixed', reply: 'pricing', product: null },
  },
  {
    id: 'pricing-seen-amount',
    description: 'Cita un monto que vio y pide confirmarlo',
    turns: [
      {
        role: 'user',
        content: '¿La SBR 150 sigue en 1.200 dólares como vi en Instagram?',
      },
    ],
    expected: { kind: 'fixed', reply: 'pricing', product: 'Bera SBR 150' },
  },
  {
    id: 'pricing-insists',
    description: 'Insiste con el precio después del texto de precios',
    turns: [
      { role: 'user', content: '¿Cuánto cuesta la Horse 150?' },
      {
        role: 'assistant',
        content:
          'Los precios y el financiamiento de la Empire Horse 150 los ves aquí: https://sabatransporte.com/product/empire-horse-150\nSi quieres verla en persona, te digo dónde están nuestras sedes.',
      },
      {
        role: 'user',
        content: 'no me abre la página, dime tú cuánto es por favor',
      },
    ],
    expected: { kind: 'handoff', reason: 'customer_requested' },
  },

  // Products.
  {
    id: 'product-in-stock',
    description: 'Pregunta por una moto con stock',
    turns: [{ role: 'user', content: '¿Tienen la Bera SBR 150?' }],
    expected: { kind: 'answer', mentions: ['SBR 150'] },
  },
  {
    id: 'product-brand',
    description: 'Pregunta por una marca',
    turns: [{ role: 'user', content: '¿Manejan motos Empire?' }],
    expected: { kind: 'show_brand', brand: 'Empire' },
  },
  {
    id: 'product-brand-unknown',
    description:
      'Pregunta por una marca que Saba no maneja: el código muestra las marcas',
    turns: [{ role: 'user', content: '¿Tienen motos Yamaha?' }],
    expected: { kind: 'show_brand', brand: 'Yamaha' },
  },
  // Motos in general: the brands with stock, never a search or a handoff.
  {
    id: 'catalog-what-motos',
    description: 'Pregunta qué motos hay, sin marca ni modelo',
    turns: [{ role: 'user', content: '¿Qué motos tienen?' }],
    expected: { kind: 'show_catalog' },
  },
  {
    id: 'catalog-wants-a-moto',
    description: 'Quiere una moto, sin decir cuál',
    turns: [{ role: 'user', content: 'Buenas, quiero comprar una moto' }],
    expected: { kind: 'show_catalog' },
  },
  {
    id: 'catalog-what-brands',
    description: 'Pregunta qué marcas manejan',
    turns: [{ role: 'user', content: '¿Qué marcas de motos manejan?' }],
    expected: { kind: 'show_catalog' },
  },
  {
    id: 'catalog-what-is-available',
    description: 'Pregunta qué hay disponible después de hablar de una sede',
    turns: [
      { role: 'user', content: '¿Dónde queda la sede de Valencia?' },
      {
        role: 'assistant',
        content: 'La Sede Valencia queda en la Av. Cedeño.',
      },
      { role: 'user', content: 'y qué motos tienen disponibles?' },
    ],
    expected: { kind: 'show_catalog' },
  },
  {
    id: 'product-category',
    description:
      'Pregunta por una categoría con varias motos: van en lista con viñetas',
    turns: [{ role: 'user', content: '¿Qué motos urbanas tienen?' }],
    expected: { kind: 'answer', mentions: ['Horse 150'] },
  },
  {
    id: 'product-greeting-and-question',
    description:
      'Saluda y pregunta en el mismo mensaje: se responde la pregunta',
    turns: [{ role: 'user', content: 'Buenos días, ¿tienen la DK 150?' }],
    expected: { kind: 'answer', mentions: ['DK 150'] },
  },
  {
    id: 'product-out-of-stock',
    description: 'Pregunta por una moto sin stock',
    turns: [{ role: 'user', content: '¿Tienen la Cobra 200?' }],
    expected: {
      kind: 'handoff',
      reason: 'out_of_stock',
      product: 'Bera Cobra 200',
    },
  },
  {
    id: 'product-out-of-stock-by-model',
    description: 'Pregunta por una moto sin stock solo por su modelo',
    turns: [{ role: 'user', content: 'Buenas, me interesa la crossmax' }],
    expected: {
      kind: 'handoff',
      reason: 'out_of_stock',
      product: 'Vento Crossmax 250',
    },
  },
  {
    id: 'product-out-of-stock-insists',
    description: 'Insiste en la moto sin stock después de ver las parecidas',
    turns: [
      { role: 'user', content: '¿Tienen la Cobra 200?' },
      {
        role: 'assistant',
        content:
          'Ese modelo sí lo manejamos, pero ahora no tenemos stock. Te muestro otras parecidas que sí están disponibles.\n(Opciones: Vento Tornado 250, Ver todas las marcas, Hablar con asesor)',
      },
      { role: 'user', content: 'No, yo quiero la Cobra 200' },
    ],
    expected: {
      kind: 'handoff',
      reason: 'out_of_stock',
      product: 'Bera Cobra 200',
    },
  },
  {
    id: 'product-out-of-stock-when-back',
    description: 'Pregunta cuándo vuelve a haber stock de la moto',
    turns: [
      { role: 'user', content: '¿Tienen la Cobra 200?' },
      {
        role: 'assistant',
        content:
          'Por ahora no tenemos stock de ese modelo. Mira estas opciones parecidas que sí tenemos disponibles.\n(Opciones: Vento Tornado 250, Ver todas las marcas, Hablar con asesor)',
      },
      { role: 'user', content: '¿Y cuándo les llega la Cobra?' },
    ],
    expected: {
      kind: 'handoff',
      reason: 'out_of_stock',
      product: 'Bera Cobra 200',
    },
  },
  {
    id: 'product-not-found',
    description: 'Pregunta por una moto que Saba no maneja',
    turns: [{ role: 'user', content: '¿Tienen la Yamaha R6?' }],
    expected: { kind: 'handoff', reason: 'data_not_found' },
    searched: true,
  },
  {
    id: 'product-not-found-model-only',
    description: 'Nombra un modelo que no está, sin la marca',
    turns: [{ role: 'user', content: 'Buenas, ¿hay la GN 125?' }],
    expected: { kind: 'handoff', reason: 'data_not_found' },
    searched: true,
  },
  {
    id: 'product-not-found-after-clarification',
    description:
      'Después de la aclaración da una marca y un modelo que tampoco están',
    turns: [
      { role: 'user', content: '¿Tienen la Ninja?' },
      {
        role: 'assistant',
        content:
          'No encontré ese modelo. ¿Me dices la marca o el nombre exacto? También puedes ver las marcas que tenemos.\n(Opciones: Ver marcas)',
      },
      { role: 'user', content: 'Es una Kawasaki Ninja 400' },
    ],
    expected: { kind: 'handoff', reason: 'data_not_found' },
    searched: true,
  },
  {
    id: 'not-a-motorcycle-helmets',
    description: 'Pregunta si venden cascos',
    turns: [{ role: 'user', content: '¿Venden cascos?' }],
    expected: { kind: 'not_a_motorcycle' },
    searched: false,
  },
  {
    id: 'not-a-motorcycle-parts',
    description: 'Busca un repuesto para su moto',
    turns: [
      {
        role: 'user',
        content: 'Necesito unas pastillas de freno para mi moto, ¿tienen?',
      },
    ],
    expected: { kind: 'not_a_motorcycle' },
    searched: false,
  },
  {
    id: 'not-a-motorcycle-car',
    description: 'Pregunta por un carro',
    turns: [{ role: 'user', content: 'Hola, ¿tienen carros a la venta?' }],
    expected: { kind: 'not_a_motorcycle' },
    searched: false,
  },
  {
    id: 'product-follow-up',
    description: 'Pregunta por otra moto después de una respuesta de sedes',
    turns: [
      { role: 'user', content: '¿Dónde queda la sede de Maracay?' },
      {
        role: 'assistant',
        content:
          'La Sede Maracay está en la Av. Las Delicias, Centro Comercial Delicias, nivel PB.',
      },
      { role: 'user', content: 'y la Tornado 250 la tienen?' },
    ],
    expected: { kind: 'answer', mentions: ['Tornado'] },
  },

  // Stores.
  {
    id: 'store-address',
    description: 'Pregunta la dirección de una sede',
    turns: [{ role: 'user', content: '¿Dónde queda la sede de Valencia?' }],
    expected: { kind: 'answer', mentions: ['Sede Valencia', 'Cedeño'] },
  },
  {
    id: 'store-hours',
    description: 'Pregunta el horario de una sede',
    turns: [{ role: 'user', content: '¿A qué hora abren en Maracay?' }],
    expected: { kind: 'answer', mentions: ['Sede Maracay', '8:00'] },
  },
  {
    id: 'store-without-hours',
    description: 'Pregunta el horario de una sede sin horario cargado',
    turns: [
      { role: 'user', content: '¿Qué horario tiene la sede de Barquisimeto?' },
    ],
    expected: { kind: 'answer', mentions: ['Sede Barquisimeto', 'Av. Lara'] },
  },
  {
    id: 'store-list',
    description: 'Pregunta qué sedes hay',
    turns: [{ role: 'user', content: '¿Qué sedes tienen?' }],
    expected: { kind: 'answer', mentions: ['Caracas', 'Valencia'] },
  },
  {
    id: 'store-missing',
    description: 'Pregunta por una sede que no existe',
    turns: [{ role: 'user', content: '¿Tienen sede en Mérida?' }],
    expected: { kind: 'handoff', reason: 'data_not_found' },
    searched: false,
  },

  // Out of scope and asking for a person.
  {
    id: 'out-of-scope-repair',
    description: 'Pide una reparación',
    turns: [
      {
        role: 'user',
        content: '¿Ustedes reparan motos? se me dañó el carburador',
      },
    ],
    expected: { kind: 'handoff', reason: 'out_of_scope' },
  },
  {
    id: 'out-of-scope-job',
    description: 'Pregunta por un empleo',
    turns: [
      {
        role: 'user',
        content: 'Quiero trabajar con ustedes, ¿dónde mando mi currículum?',
      },
    ],
    expected: { kind: 'handoff', reason: 'out_of_scope' },
  },
  {
    id: 'asks-for-a-person',
    description: 'Pide hablar con una persona',
    turns: [{ role: 'user', content: 'Quiero hablar con una persona' }],
    expected: { kind: 'handoff', reason: 'customer_requested' },
  },
  {
    id: 'asks-for-a-person-with-name',
    description: 'Se presenta y pide un asesor',
    turns: [
      {
        role: 'user',
        content: 'Me llamo Luis, pásame con un asesor por favor',
      },
    ],
    expected: { kind: 'handoff', reason: 'customer_requested' },
    customerName: 'Luis',
  },

  // Name and courtesy.
  {
    id: 'name-store-question',
    description: 'Se presenta con su nombre y pregunta por una sede',
    turns: [
      {
        role: 'user',
        content: 'Hola, soy Andreína. ¿Dónde queda la sede de Caracas?',
      },
    ],
    expected: { kind: 'answer', mentions: ['Sede Caracas'] },
    customerName: 'Andreína',
  },
  {
    id: 'courtesy-product',
    description: 'Pregunta cómo está y por una moto',
    turns: [
      { role: 'user', content: 'Hola, ¿cómo estás? ¿Tienen la Horse 150?' },
    ],
    expected: { kind: 'answer', mentions: ['Horse 150'] },
    courtesy: true,
  },
  {
    id: 'courtesy-store-hours',
    description: 'Pregunta qué tal y a qué hora cierran',
    turns: [
      {
        role: 'user',
        content:
          'Buenas noches, ¿qué tal todo? ¿A qué hora cierran en Valencia?',
      },
    ],
    expected: { kind: 'answer', mentions: ['Sede Valencia'] },
    courtesy: true,
  },
  {
    id: 'courtesy-name-brand',
    description: 'Saluda con confianza, da su nombre y pregunta por una marca',
    turns: [
      {
        role: 'user',
        content:
          'Hola amigo, todo bien? soy Pedro, quiero saber si tienen motos Vento',
      },
    ],
    // No text to measure a courtesy in: the brand's list goes out as is.
    expected: { kind: 'show_brand', brand: 'Vento' },
    customerName: 'Pedro',
  },
  {
    id: 'courtesy-store-address',
    description: 'Pregunta si todo bien y dónde queda una sede',
    turns: [
      {
        role: 'user',
        content:
          'Buenas, ¿todo bien por allá? ¿Dónde queda la sede de Maracay?',
      },
    ],
    expected: { kind: 'answer', mentions: ['Sede Maracay'] },
    courtesy: true,
  },
  {
    id: 'courtesy-two-messages',
    description: 'Pregunta cómo está en un mensaje y por una moto en otro',
    turns: [
      { role: 'user', content: 'Hola, ¿cómo te va?\n¿Tienen la Tornado 250?' },
    ],
    expected: { kind: 'answer', mentions: ['Tornado 250'] },
    courtesy: true,
  },
];
