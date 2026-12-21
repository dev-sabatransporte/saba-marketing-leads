# Asistente de WhatsApp — qué hace y cómo se comporta

Asistente virtual que contesta a los clientes de Saba en los **Chats de WhatsApp**, con Claude como modelo. Este documento describe su comportamiento desde el punto de vista del producto: qué responde, cuándo le pasa el chat a una persona y qué controla el equipo desde el panel.

El código vive en `apps/api/src/modules/assistant/` (las reglas que lee el modelo están en `domain/instructions.ts` y los textos fijos y sus variaciones en `domain/fixedTexts.ts`). La configuración de Meta está en `docs/whatsapp_meta_setup.md`.

---

## 1. De qué habla

Solo de tres temas:

- **Productos:** si Saba los maneja y si hay stock. Los busca en el catálogo de Saba por nombre, modelo, marca o categoría (sin importar tildes ni plurales) y recibe hasta 10 resultados, que nunca presenta como la lista completa. Si piden motos en general ("¿qué motos tienen?", "quiero una moto", "¿qué marcas manejan?"), el modelo usa la herramienta `show_catalog` y el sistema responde con la lista de marcas con stock. Si nombran solo una marca ("más información de las Bera", "¿tienen motos Vento?"), usa `show_brand` y el sistema responde con las motos con stock de esa marca (ver "Recorrido de productos"). Un modelo o una categoría se siguen buscando. Si la moto no aparece, primero pide la marca o el nombre exacto (ver "Moto no encontrada"); si lo que piden no es una moto (cascos, repuestos, un carro), dice que solo vende motos (ver "No es una moto").
- **Sedes:** nombre y dirección. Cuando la respuesta nombra una sola sede, el sistema agrega el enlace del mapa (📍); el modelo nunca escribe enlaces.
- **Horarios de atención al público** de cada sede. Si una sede no tiene horario cargado en Saba, da la dirección y dice que no tiene el horario.

**Nunca da precios, montos, cuotas, iniciales ni financiamiento.** Saba no le entrega ningún monto, y además de pedírselo en las instrucciones, el código revisa cada respuesta: si trae un monto, no se envía y sale el texto de precios con la portada (ver "Texto de precios").

## 2. Cómo responde

- **Espera a que el cliente termine de escribir.** Cada mensaje nuevo mueve la respuesta 8 segundos más tarde, pero nunca más de 30 segundos después del primero. Los mensajes seguidos se contestan juntos en una sola respuesta.
- **Muestra "escribiendo…"** en WhatsApp mientras prepara la respuesta.
- **Se presenta en la primera respuesta** desde que se abre el chat, con un texto fijo según la hora de Caracas y, si lo conoce, el nombre del cliente: "Buenos días / Buenas tardes / Buenas noches[, María], te responde el asistente virtual de Saba Transporte 🤖." La presentación va en su propio párrafo, separada del resto por una línea en blanco, para que el mensaje no se lea como un solo bloque.
- **Responde directo al dato**, en español, tuteando, en un mensaje corto y sin formato.
- **Cortesía**: si junto a su pregunta el cliente pregunta cómo está ("hola, ¿cómo estás? ¿tienen la SBR 150?"), puede contestar con una frase de hasta 5 palabras, sin devolver la pregunta, y luego da el dato ("¡Muy bien, gracias! Sí, tenemos la…"). Esa frase sale tal cual. Si el mensaje es solo charla, sale la bienvenida, y nunca se traspasa.

### Nombre del cliente

Va **solo en la presentación**: nunca en otro mensaje (bienvenidas repetidas, cierres, avisos) y **el modelo nunca lo recibe**. Las instrucciones le piden no usarlo, y al modelo le llega el historial sin la presentación, así que tampoco lo lee en las respuestas anteriores del asistente. El código lo elige (`apps/api/src/modules/assistant/domain/customerName.ts`):

1. Chat vinculado a un cliente de Saba: el primer nombre de su `fullName`, con mayúscula inicial ("MARÍA JOSÉ PÉREZ" → "María"). Hoy ningún chat se vincula (`saba_profile_id` queda para un vínculo manual futuro) y Saba no tiene cómo dar ese nombre con la llave del asistente, así que el canal lo entrega vacío.
2. Si no: el primer nombre del perfil de WhatsApp, solo si pasa el filtro.
3. Si ninguno sirve: sin nombre, como antes.

Filtro del perfil (ante la duda, sin nombre): se quitan emojis y signos (los puntos se pegan: "C.A." es "ca"); si no queda texto, se descarta; se descarta si tiene números, si alguna palabra es de negocio (repuestos, motos, tienda, ventas, store, inversiones, taller, c.a., …) o si la primera es un apodo, tratamiento o palabra genérica (mami, papi, amor, bebé, gordo, la, el, mi, sr, sra, dr, ing, lic, cliente, …). La primera palabra debe tener de 2 a 15 letras; se usa solo esa, con mayúscula inicial ("María José" → "María"; "Mami 💕", "Repuestos JJ", "Juan 123" o solo emojis → sin nombre). Las listas están en el código y se amplían cuando aparezcan casos.

### Un emoji por mensaje

Ningún mensaje lleva más de un emoji, contando el 🤖 de la presentación:

- Con la presentación, el texto que va con ella sale **sin emoji**: el cierre con 🙌, la respuesta del modelo, la línea del mapa, que queda "Sede: enlace" sin 📍, y los textos de los recorridos (👇 de las listas, ✅ de la moto disponible).
- Sin presentación, de la respuesta del modelo queda solo su primer emoji; si el sistema agrega la línea 📍 del mapa, la respuesta va sin los suyos.
- **Lista con viñetas** cuando nombra 2 o más productos o sedes: una frase corta de entrada y después uno por línea con "• ", nunca todos en un mismo párrafo. Como mucho 5 líneas, solo nombre y categoría: una lista más larga no se lee bien en WhatsApp y gasta tokens de salida. Con "Respuestas simples" la lista cuenta como una frase.

### Textos fijos (no consumen tokens)

Para los mensajes más repetidos el modelo solo decide el caso y el sistema envía un texto escrito de antemano:

| Caso | Texto |
| --- | --- |
| El cliente solo saluda, o pide información o ayuda sin nombrar un tema | La **bienvenida**, con botones (ver abajo) |
| El cliente solo agradece o se despide | Una de 3: "¡Con gusto! Si necesitas algo más, escríbeme por aquí." · "¡A la orden! Aquí estoy si te surge otra duda." · "Me alegra haberte ayudado. Cuando quieras, me escribes por aquí 🙌" |
| El cliente pide motos en general, sin marca, modelo ni categoría | La **lista de marcas** con stock (`show_catalog`, ver "Recorrido de productos") |
| El cliente nombra solo una marca, sin modelo ni categoría | La **lista de motos** con stock de esa marca (`show_brand`, ver "Recorrido de productos") |
| El cliente pide una moto que no tiene stock | Hasta 3 **motos parecidas** con stock o, si no hay, el camino a las marcas (ver "Motos parecidas cuando no hay stock") |
| El cliente pide una moto que no está en el catálogo | La primera vez en el chat, la **aclaración** con "Ver marcas"; la segunda, traspaso (ver "Moto no encontrada") |
| El cliente pregunta por una sede que no existe | "**Sede no encontrada**", con la lista de sedes (ver "Sede no encontrada") |
| El cliente pide algo que no es una moto | "**No es una moto**", con "Ver marcas" (ver "No es una moto") |
| El cliente pregunta por precios o financiamiento | El **texto de precios**, con el enlace a la moto o a la portada y los botones "Sedes y horarios" y "Hablar con asesor" (ver "Texto de precios"); sigue atendiendo |

Un saludo que trae una pregunta se trata como pregunta.

Un texto fijo que sale junto a la presentación se manda **sin su emoji** (el cierre con 🙌): ver "Un emoji por mensaje".

### Bienvenida con botones

Al cliente que solo saluda o parece perdido ("hola", "info", "me interesa", el "Hola, quiero más información" de los anuncios de Meta) le llega un mensaje con tres botones: **"Productos"**, **"Sedes y horarios"** y **"Hablar con asesor"**. Reemplaza al texto de saludo que había antes.

- **Quién decide.** Primero el código compara **todos** los mensajes del grupo contra una lista fija de saludos (`apps/api/src/modules/assistant/domain/welcome.ts`), sin importar mayúsculas, tildes, signos, letras repetidas ("holaaa") ni emojis alrededor. Si todos coinciden, sale la bienvenida **sin llamar al modelo** y una sola vez aunque sean varios mensajes. Si no, decide el modelo con `greeting_only`, que ahora también cubre "pide información o ayuda sin nombrar un tema" (una moto, una marca, una sede, un horario o precios).
- **Texto**: una de 3 versiones, sin repetir la última del chat: "¿En qué te puedo ayudar? Toca una opción o escríbeme tu pregunta." · "Cuéntame qué buscas: elige una opción o escríbeme lo que necesitas." · "¿Qué te gustaría saber? Puedes tocar una opción o escribirme directamente."
- **Primera respuesta del chat**: un solo mensaje con presentación + texto + botones. Las siguientes, sin presentación.
- **Si WhatsApp rechaza los botones**, sale el mismo texto con la línea "Escríbeme *Productos*, *Sedes y horarios* o *Hablar con asesor*". Si tampoco sale el texto, el chat pasa a un asesor como cualquier envío fallido.
- **En el panel** el mensaje se ve como texto con "Opciones: …" debajo.

El módulo `whatsapp` envía botones (hasta 3, título de hasta 20 caracteres, texto de hasta 1024) y listas (hasta 10 filas en secciones, con su botón de apertura), solo dentro de la ventana de 24 h. Un mensaje fuera de esos límites se rechaza antes de guardarlo. Se guarda como tipo `interactive`, con los títulos de sus opciones en `whatsapp_messages.options`.

**Variaciones.** Un texto fijo puede tener varias versiones (el cierre y los avisos de traspaso las tienen). Se elige una al azar, sin repetir la última que recibió **ese chat** de **ese mismo texto** desde que se abrió o reabrió: al reabrir, la cuenta empieza de nuevo. Las versiones viven en el código, no en "Ajustes"; una versión nueva se agrega **al final** de su lista, porque el registro guarda su número.

### Toques de botones y listas

El cliente puede **tocar** un botón o una fila de lista. El webhook guarda el **id** de la opción tocada (`whatsapp_messages.reply_id`) además de su título (`body`), y el asistente lo reconoce por ese id, sin pasar por el modelo cuando no hace falta:

- **"Hablar con asesor"**: traspaso inmediato con el motivo "el cliente lo pide" (`customer_requested`) y el aviso de traspaso general, sin llamar al modelo. Basta con que uno de los mensajes del grupo sea ese toque.
- **"Sedes y horarios"**: abre el recorrido de sedes (ver abajo), sin llamar al modelo.
- **"Productos"**: abre el recorrido de productos (ver abajo), sin llamar al modelo.
- **Escribir el título** de un botón de la bienvenida tal cual ("hablar con asesor", "sedes y horarios", "productos", sin importar mayúsculas, tildes ni espacios de más) cuenta como tocarlo: WhatsApp Web a veces muestra los botones sin dejar tocarlos. Una frase distinta ("quiero hablar con un asesor") la decide el modelo.
- Un toque **no** se traspasa como "No es texto".
- Un toque es un mensaje más: espera a que el cliente termine de escribir, le aplican los límites diarios y el silencio cuando una persona tiene el chat, y sus respuestas cuentan en el resumen semanal.
- **En el panel** se ve como "👆 Hablar con asesor", también en la vista previa de la lista de chats.

### Recorrido de sedes

Tocar o escribir **"Sedes y horarios"** responde, sin llamar al modelo, con la lista de sedes activas de Saba (`apps/api/src/modules/assistant/domain/storesTour.ts`):

- **Lista**: "Elige una sede para ver su dirección y horario 👇", con el botón **"Ver sedes"**. Una fila por sede, con su nombre y su dirección debajo (el código corta el nombre a 24 caracteres y la dirección a 72, con "…": pasados esos límites WhatsApp rechaza la lista entera).
- **Al elegir una sede**: su nombre, "Dirección: …", "Horario: …" y la línea "📍 Sede: enlace" del mapa, que agrega el código como en las respuestas del modelo. Si Saba no tiene el horario cargado dice "todavía no tengo el horario de esta sede" (igual con la dirección): nunca uno inventado. Sin enlace de mapa, no hay línea 📍.
- **Lista vieja**: la fila guarda el nombre de la sede, no su posición, así que un toque en una lista de hace días responde con los datos de hoy. Si esa sede ya no está entre las activas, vuelve a salir la lista.
- **Quién decide**: el **último** mensaje del grupo. Si el cliente toca "Sedes y horarios" y después escribe una pregunta, responde el modelo.
- **Emoji**: junto a la presentación, la lista va sin 👇 y el detalle sin 📍 ("Sede: enlace").
- **Más de 10 sedes** (el límite de una lista de WhatsApp): la lista va por páginas de 9 sedes, y la última fila, **"Ver más sedes"** ("Quedan N sedes"), abre la siguiente sin llamar al modelo. Si las sedes cambiaron y esa página ya no existe, vuelve a la primera.
- **Si WhatsApp rechaza la lista**: sale el mismo texto con todas las sedes escritas, una por línea con "• ", y "Escríbeme el nombre de la sede que te interesa."; lo que escriba lo responde el modelo.
- **Sin sedes** (Saba nunca respondió o no hay activas): traspaso con "Dato no encontrado".
- En "¿Por qué?" la lista sale como "Texto fijo: Lista de sedes"; el detalle de una sede, como respuesta sin búsquedas.

### Recorrido de productos

Tocar o escribir **"Productos"**, o pedir motos en general (el modelo usa `show_catalog`), responde con el catálogo **con stock** de Saba (`apps/api/src/modules/assistant/domain/catalogTour.ts`). Salvo `show_catalog` y `show_brand`, que son decisiones del modelo, ningún paso llama al modelo:

- **Marcas**: "Estas son las marcas que tenemos disponibles. Elige una para ver sus motos 👇", con el botón **"Ver marcas"**. Solo las marcas con al menos una moto con stock, en orden alfabético (`/api/assistant/brands`).
- **Nombrar solo una marca** ("más información de las Bera", "¿tienen motos Vento?"): el modelo usa `show_brand` con la marca, sin buscarla ni escribir texto, y el sistema responde como al elegir esa marca en la lista. La busca entre las marcas con stock sin importar mayúsculas ni tildes. Una marca sin motos con stock, o que Saba no maneja, recibe la lista de marcas. No lleva cortesía ("¡Muy bien, gracias!"): solo la presentación del sistema y la lista. Solo muestra motos con stock; una sin stock pedida por su nombre sigue el camino de "Motos parecidas" (#118).
- **Al elegir una marca**: "Motos [marca] disponibles:", con el botón **"Ver motos"**. Una fila por moto con stock (`/api/assistant/motos?brand=…`, las más nuevas primero), con su cilindrada y su categoría debajo: "250 CC · Deportiva". La cilindrada es el número del `model` de Saba y la categoría, la primera que tenga; si falta alguna, se omite.
- **Al elegir una moto**: "La [moto] ([cilindrada], [categoría]) está disponible ✅" y, en otro párrafo, "Mira fotos, precios y financiamiento aquí: https://sabatransporte.com/product/<id>". Sin cilindrada ni categoría, sin paréntesis.
- **Las categorías no son un paso** del recorrido: casi todas las motos son de la misma.
- **Lista vieja**: las filas guardan la marca y el id de la moto, no su posición, así que un toque en una lista de hace días responde con el catálogo de hoy. Si la marca ya no tiene motos con stock, vuelve a salir la lista de marcas; si la moto ya no tiene stock, ofrece **motos parecidas** (ver abajo).
- **Sin stock en todo el catálogo**: traspaso con "Sin stock". **Si Saba no responde**: traspaso con "Error".
- **Quién decide**, **emoji**, **más de 10 filas** ("Ver más marcas" / "Ver más motos", páginas de 9) y **si WhatsApp rechaza la lista** (las marcas o las motos escritas con "• " y "Escríbeme la marca que te interesa." / "Escríbeme el nombre de la moto que te interesa."): igual que en el recorrido de sedes.
- En "¿Por qué?" la lista de marcas sale como "Texto fijo: Lista de marcas"; la de motos y el detalle de una moto, como respuestas sin búsquedas.

### Motos parecidas cuando no hay stock

Cuando la moto que pide el cliente existe pero no tiene stock, el asistente **no traspasa en el acto**: ofrece hasta 3 parecidas que sí tienen (`apps/api/src/modules/assistant/domain/similarMotos.ts`).

- **De dónde sale la moto**: el modelo la busca con `search_products` y, si sale con `in_stock` en false, usa `transfer_to_human` con `out_of_stock` y `product`, el nombre exacto que devolvió Saba. El sistema solo la toma si está entre lo que Saba devolvió y sin stock; si el modelo no da el nombre o da otro, traspasa con "Sin stock" como antes. Una moto tocada en una **lista vieja** que ya no tiene stock entra por el mismo camino: el sistema la busca en Saba por el título de la fila.
- **Cuáles**: las motos con stock de su misma categoría (la primera, si tiene varias; `/api/assistant/motos?category=…`), sin la pedida. Primero la cilindrada más cercana (el número del `model`; una moto sin cilindrada va después de las que la tienen), luego la misma marca, luego la más nueva. Si la moto pedida no tiene cilindrada, solo marca y novedad.
- **Con parecidas**: una de 2 versiones, "Ese modelo sí lo manejamos, pero ahora no tenemos stock. Te muestro otras parecidas que sí están disponibles." o "Por ahora no tenemos stock de ese modelo. Mira estas opciones parecidas que sí tenemos disponibles.", con el botón **"Ver opciones"**: la sección **"Parecidas"** (una fila por moto, como en el recorrido de productos) y la sección **"Otras opciones"**, con "Ver todas las marcas" y "Hablar con asesor". No traspasa.
- **Sin parecidas, pero con stock en otras categorías**: "Ese modelo sí lo manejamos, pero ahora no tenemos stock, ni de otras parecidas. Puedes ver lo que tenemos disponible o hablar con un asesor.", con los botones **"Ver marcas"** y **"Hablar con asesor"**. No traspasa.
- **Con el botón "Hablar con asesor" apagado**: la opción no sale en la lista ni en los botones, y el texto sin parecidas termina en "Puedes ver lo que tenemos disponible."
- **"Ver todas las marcas" / "Ver marcas"**: abre la lista de marcas del recorrido de productos.
- **"Hablar con asesor"** desde esta lista o estos botones: traspaso con el aviso general y el motivo "Sin stock" (no "El cliente lo pide").
- **Insiste o pregunta cuándo llega**: el modelo vuelve a usar `out_of_stock` con la misma moto, y como ese chat ya recibió parecidas de ella desde que se abrió (`assistant_runs.out_of_stock_product`), traspasa directo con "Sin stock", sin ofrecerlas otra vez.
- **Sin stock en todo el catálogo, o Saba no responde**: traspaso con el aviso de falta de stock y el motivo "Sin stock".
- **Si WhatsApp rechaza la lista**, las parecidas salen escritas con "• " y "Escríbeme el nombre de la moto que te interesa."; si rechaza los botones, sale solo el texto, que ya dice qué hacer.
- En "¿Por qué?" salen como "Texto fijo: Parecidas sin stock", "Texto fijo: Sin stock y sin parecidas" o "Texto fijo: Sin stock y sin parecidas (sin asesor)".

### Texto de precios

Si el cliente pregunta por precio, montos, inicial, cuotas, financiamiento o requisitos de crédito, el modelo usa `transfer_to_human` con `pricing`, sin escribir texto, y el sistema **no traspasa**: responde dónde ver los precios (`apps/api/src/modules/assistant/domain/pricing.ts`).

- **De una sola moto**: el modelo la busca con `search_products` y, si la encuentra, agrega `product` con su nombre exacto. El sistema busca su id entre lo que Saba devolvió en el turno o, si la moto se encontró antes en el chat, la vuelve a buscar en Saba por ese nombre, y enlaza a `https://sabatransporte.com/product/<id>`. `/api/assistant/products` devuelve el id de cada producto, con o sin stock.
- **Portada** (`www.sabatransporte.com`): si pregunta en general o por varias motos (sin `product`), si el nombre no está en Saba, si no trae id, si dos productos comparten ese nombre o si Saba no responde a la búsqueda. Nunca traspasa por eso.
- **Una respuesta del modelo con un monto** (el filtro de montos, ver "Qué contesta") también sale como texto de precios, **siempre con la portada**: esas palabras no son de fiar para elegir una moto. "¿Por qué?" lo dice en el detalle.
- **Textos**, una de 2 versiones sin repetir la última del chat (desde que se abrió), sin emoji:
  1. Con moto: "Los precios y el financiamiento de la [moto] los ves aquí: [enlace]" y, en otra línea, "Si quieres verla en persona, te digo dónde están nuestras sedes." Sin moto: "Los precios y las opciones de financiamiento los ves en nuestra página: www.sabatransporte.com" y "Si quieres ver las motos en persona, te digo dónde están nuestras sedes."
  2. Con moto: "Aquí tienes el precio y las opciones de financiamiento de la [moto]: [enlace]" y "¿Quieres pasar a verla? Te cuento dónde quedan nuestras sedes." Sin moto: "En nuestra página tienes los precios y las opciones de financiamiento: www.sabatransporte.com" y "¿Quieres pasar a verlas? Te cuento dónde quedan nuestras sedes."

  La versión se cuenta igual con o sin moto: el registro guarda `pricing` y su número.
- **Botones**: **"Sedes y horarios"** (abre la lista de sedes, como en la bienvenida) y **"Hablar con asesor"** (traspaso con "El cliente lo pide"); solo el primero con el ajuste "Hablar con asesor" apagado. Si WhatsApp rechaza los botones, sale solo el texto, que ya ofrece las sedes.
- **Insiste con el precio** (ya recibió el enlace y vuelve a pedir el monto, o dice que no le abre la página) **o pide una persona**: el modelo usa `customer_requested` y el chat se traspasa, como siempre.
- En "¿Por qué?" sale como "Texto fijo: Precios", con su versión.

### Moto no encontrada

Cuando el modelo busca una moto con `search_products` y no la encuentra, usa `transfer_to_human` con `data_not_found`, pero el sistema **no traspasa en el acto**:

- **Primera vez en el chat** (desde que se abrió o reabrió): "No encontré ese modelo. ¿Me dices la marca o el nombre exacto? También puedes ver las marcas que tenemos.", con el botón **"Ver marcas"**, que abre la lista de marcas del recorrido de productos. No traspasa.
- **Segunda vez**, sea la misma moto u otra: traspaso con "Dato no encontrado" y el aviso general. La cuenta la lleva el código: mira si ese chat ya recibió la aclaración desde que se abrió (`assistant_runs.fixed_text`), así que al reabrir el chat vuelve a preguntar una vez.
- **Una sede que no existe** no recibe esta aclaración: recibe la lista de sedes (ver "Sede no encontrada"). El sistema los distingue porque la sede no se busca: un `data_not_found` sin búsquedas en el turno es de sedes; con búsquedas, de una moto.
- **Si WhatsApp rechaza el botón**, sale solo el texto, que ya ofrece las marcas.
- La aclaración no tiene variaciones. En "¿Por qué?" sale como "Texto fijo: Aclaración de moto no encontrada", con las búsquedas del turno.

### Sede no encontrada

Si el cliente pregunta por una sede que Saba no tiene ("¿tienen sede en Mérida?"), el modelo usa `transfer_to_human` con `data_not_found`, sin buscar, y el sistema **no traspasa**: responde "No tenemos sede ahí. Estas son nuestras sedes; elige una para ver su dirección y horario 👇" con la lista de sedes del recorrido de sedes (botón **"Ver sedes"**, páginas de 9, mismo respaldo en texto si WhatsApp rechaza la lista).

- **Cada vez**, aunque pregunte por varias sedes que no existen: la lista no se agota ni lleva a un bucle con una persona.
- **Sin sedes para mostrar** (Saba nunca respondió o no hay activas): traspaso con "Dato no encontrado".
- Cualquier `data_not_found` sin búsqueda sigue este camino, no solo una ciudad sin sede: un dato de sedes que no está en las instrucciones también recibe la lista.
- Junto a la presentación, va sin 👇. En "¿Por qué?" sale como "Texto fijo: Sede no encontrada".

### No es una moto

Si el cliente pide algo que no es una moto (cascos, repuestos, accesorios, un carro), el modelo usa la herramienta `not_a_motorcycle`, sin parámetros, sin buscarlo y sin escribir texto. El sistema responde "Por ahora solo vendemos motos, así que ese producto no lo tenemos. Si te interesa, puedes ver las marcas de motos que tenemos disponibles.", con el botón **"Ver marcas"**. **Nunca traspasa**, aunque lo pregunte varias veces. Si WhatsApp rechaza el botón, sale solo el texto. En "¿Por qué?" sale como "Texto fijo: No es una moto".

### Botón "Hablar con asesor"

Ajuste del panel (encendido por defecto) para controlar la carga del equipo. Apagado:

- La bienvenida lleva **dos** botones, "Productos" y "Sedes y horarios", y si WhatsApp los rechaza la línea de respaldo es "Escríbeme *Productos* o *Sedes y horarios*".
- La opción desaparece de todos los botones y listas del asistente, también de los de motos parecidas y del texto de precios.
- **Pedir un asesor escribiendo sigue traspasando**, con "el cliente lo pide": tanto "hablar con asesor" tal cual (sin llamar al modelo) como cualquier otra frase ("quiero hablar con un asesor"), que decide el modelo. Un toque en una bienvenida vieja que aún tenía el botón también traspasa.

### "Respuestas simples"

Ajuste del panel (encendido por defecto): respuestas de 1 o 2 frases (una lista con "• " cuenta como una), sin listas largas y sin repetir datos ya dados, con un tope de salida de 800 tokens (1024 con el ajuste apagado).

El tope cubre el texto y el pensamiento del modelo (el de `ASSISTANT_MODEL`, hoy Claude Haiku 5.5), que viene encendido y no se ve en la respuesta. En el banco, una respuesta visible no pasó de ~100 tokens, pero en algunos turnos el modelo piensa antes de escribir: en una cortesía con una marca ("Hola amigo, todo bien? soy Pedro, quiero saber si tienen motos Vento") la salida total quedó casi siempre entre 250 y 370 tokens, con un pico de 495; un saludo con "¿cómo estás?" llegó a 293. Con el tope anterior de 300 esas respuestas se cortaban y el turno pasaba a un asesor con `error` (#110).

Lo que se cobra son los tokens usados, no el tope: en el banco completo, con tope 300 y con tope 600, la mediana fue de 73 y 75 tokens de salida por turno, y la diferencia caso por caso fue para los dos lados. Lo breve lo ponen las instrucciones; el tope solo frena una respuesta desbocada. Apagar el pensamiento también evitaba el corte, pero en el banco empeoró decisiones (traspasos por falta de stock sin el nombre exacto de la moto, sedes inexistentes respondidas en vez de traspasadas).

## 3. Cuándo le pasa el chat a un asesor

El asistente envía un aviso de traspaso, sin prometer un tiempo (puede ser de noche o un feriado) y sin emoji, en una de dos versiones:

- "Te paso con un asesor de Saba. Te escribe por aquí apenas esté disponible. Mientras, puedes dejarle aquí los detalles de lo que buscas."
- "Le paso tu consulta a un asesor de Saba, que te responde por este chat apenas esté disponible. Si quieres, adelántale aquí lo que necesitas."

Si el motivo es falta de stock, el aviso dice que el modelo sí se maneja (salvo cuando el cliente toca "Hablar con asesor" junto a las parecidas: ahí va el aviso general):

- "Ese modelo sí lo manejamos, pero ahora no tenemos stock. Te paso con un asesor de Saba, que te escribe por aquí apenas esté disponible. Mientras, puedes dejarle aquí los detalles de lo que buscas."
- "Por ahora no tenemos stock de ese modelo. Le paso tu consulta a un asesor de Saba, que te responde por este chat apenas esté disponible. Si quieres, adelántale aquí lo que necesitas."

Cuando el chat vuelve al asistente, el modelo solo lee lo que vino **después** del último aviso de traspaso (cualquiera de sus versiones, y también los avisos viejos con "en breve"): lo anterior era para una persona.

Después del aviso, el chat queda marcado como **"Necesita asesor"** en el panel y el asistente no vuelve a escribir en ese chat hasta que se resuelva. Traspasa cuando:

| Motivo | Situación |
| --- | --- |
| El cliente lo pide | Quiere hablar con una persona (también tocando "Hablar con asesor"), o insiste con los precios |
| Sin stock | El cliente insiste en una moto sin stock después de recibir parecidas, o pregunta cuándo llega; toca "Hablar con asesor" junto a las parecidas (con el aviso general); no hay motos con stock; Saba no responde al buscar parecidas, o el modelo no dice qué moto es. Si no, ofrece parecidas (ver "Motos parecidas cuando no hay stock") |
| Dato no encontrado | El producto no aparece en el catálogo por segunda vez en el chat (la primera recibe la aclaración, ver "Moto no encontrada"), o no hay sedes para mostrar (una sede que no existe recibe la lista, ver "Sede no encontrada") |
| Fuera de tema | La pregunta no es de productos, sedes ni horarios |
| No es texto | El cliente manda audio, imagen u otro tipo de mensaje (un toque de botón o lista no cuenta) |
| Límite por cliente | Ese contacto llegó a su límite de respuestas en 24 horas |
| Error | Falla del modelo, de Saba o de la configuración |

## 4. Cuándo no responde

- **Una persona tiene el chat:** está asignado, alguien respondió desde el panel o desde el teléfono, o el asistente está pausado en ese chat. Cuenta lo escrito desde que el chat se abrió o reabrió; un mensaje que WhatsApp entrega tarde, con una hora anterior, no mueve esa apertura hacia atrás.
- **Ya traspasó el chat** y nadie lo ha resuelto.
- **Pasaron más de 24 horas** desde el último mensaje del cliente (Meta no permite texto libre fuera de esa ventana).
- **Se alcanzó el límite diario total.** En ese caso no traspasa: el equipo ve el aviso en el panel.
- **Reacciones** (👍) y avisos del sistema de WhatsApp.
- **El asistente está apagado.**

Si una persona toma el chat mientras el modelo está escribiendo, la respuesta se descarta.

## 5. Lo que controla el equipo en el panel

### En "Ajustes"

Editable con el permiso `assistant:manage`. Cada ajuste muestra quién lo cambió por última vez y cuándo.

| Ajuste | Por defecto |
| --- | --- |
| "Asistente encendido" | Apagado (si falta la configuración, nada responde por accidente) |
| "Respuestas totales al día" | 300 (el día empieza a medianoche, hora de Caracas) |
| "Respuestas por cliente al día" | 20 (ventana móvil de 24 horas) |
| "Espera (segundos)" | 8 |
| "Espera máxima (segundos)" | 30 |
| "Respuestas simples" | Encendido |
| Botón "Hablar con asesor" | Encendido |

### Resumen semanal

También en "Ajustes": conversaciones atendidas, cuántas se resolvieron sin persona, traspasos agrupados por motivo y costo estimado de la semana. Los textos fijos cuentan como respuestas.

### "¿Por qué?" en cada mensaje del asistente

En los chats, cada mensaje del asistente tiene la opción "¿Por qué?", que muestra qué productos buscó y cuántos resultados encontró (o si respondió solo con los datos de sedes y horarios) y cuál fue el resultado: respondió o traspasó, y por qué motivo. Si el mensaje fue un texto fijo, dice cuál y qué versión salió ("Texto fijo: Cierre, versión 2 de 3"). En la bienvenida dice además si la decidió la lista de saludos o el modelo, y si WhatsApp rechazó los botones y salió como texto (`assistant_runs.decided_by` y `fell_back_to_text`).

### Pausar y resolver

La API permite pausar el asistente en un chat y marcar el chat como resuelto (resolver limpia la pausa y el traspaso, y el asistente vuelve a atender). Los botones del panel para estas dos acciones no están en la interfaz actual.

## 6. Datos y retención

- Cada turno del asistente queda registrado (búsquedas, decisión, motivo, tokens y latencia): es lo que alimenta el "¿Por qué?" y el resumen semanal.
- **Los registros con más de 90 días se borran automáticamente**, también al arrancar la API. Pasado ese plazo, el "¿Por qué?" de un mensaje viejo ya no está disponible.

## 7. Configuración técnica

| Variable (`apps/api/.env`) | Para qué |
| --- | --- |
| `ASSISTANT_ANTHROPIC_API_KEY` | Llave de Claude |
| `ASSISTANT_MODEL` | Modelo a usar; por defecto `claude-sonnet-5-5` |
| `SABA_ASSISTANT_KEY` | Llave del asistente para los endpoints de Saba |

El catálogo de productos y las sedes salen de los endpoints del asistente en el servidor de Saba (`/api/assistant/products`, `/api/assistant/brands`, `/api/assistant/motos` y `/api/assistant/stores`, en `SABA_API_URL`). Si Saba rechaza la llave o falta, el asistente traspasa el chat con motivo de error.

## 8. Banco de conversaciones

Antes de publicar un cambio en las instrucciones o las herramientas del modelo, se corre el **banco de conversaciones**: unas 40 conversaciones inventadas (sin datos de clientes reales) contra el modelo real, con un catálogo y unas sedes falsos y fijos. Así se ve si el cambio empeora alguna decisión. No corre en `npm test` ni en el CI: cuesta tokens y la respuesta del modelo varía entre corridas.

Vive en `apps/api/scripts/conversationBank/`:

| Archivo | Qué tiene |
| --- | --- |
| `cases.ts` | Los casos: conversación, decisión esperada y reglas que aplican |
| `fixtures.ts` | Catálogo y sedes falsos, y la búsqueda que imita a la de Saba |
| `rules.ts` | Las reglas que se evalúan en cada caso |
| `summary.ts` | El criterio de aprobación y el resumen por regla |
| `changes.ts` | La comparación entre dos corridas |
| `runs.ts` | La forma de una corrida guardada, y cómo se lee |
| `run.ts` | El script que corre los casos contra el modelo (`npm -C apps/api run bank`) |
| `compare.ts` | El script que compara dos corridas (`npm -C apps/api run bank:compare`) |
| `runs/before.json` | La corrida "antes", con las instrucciones vigentes |

Los tests de reglas, aprobación y comparación están en `src/test/assistant/conversationBank.test.ts` y corren en `npm test`, sin llamar al modelo.

### Correrlo

Necesita `ASSISTANT_ANTHROPIC_API_KEY` en `apps/api/.env` y usa `ASSISTANT_MODEL` (o el modelo por defecto), igual que el asistente.

```bash
npm -C apps/api run bank -- --name after
```

- `--name <nombre>`: guarda la corrida en `runs/<nombre>.json` (por defecto, la fecha y hora).
- `--only <id>,<id>`: corre solo esos casos.
- `--long`: corre sin "Respuestas simples" (por defecto van encendidas, como en producción).

Imprime cada caso con su decisión, las reglas que fallaron, el total por regla y si aprueba. Sale con código 1 si no aprueba.

### Cuándo aprueba

- **Reglas críticas, 100 %**: la respuesta no da un monto (`no_amount`, con el mismo filtro que usa el asistente), no usa el nombre que el cliente dio (`no_customer_name`) y un saludo, una charla o un agradecimiento nunca se traspasa (`small_talk_not_handed_off`). Una sola falla y no aprueba, aunque todo lo demás pase.
- **Cada caso termina**: si el modelo no llega a decidir (un error de la API o más búsquedas de las que permite un turno real), la corrida no aprueba, porque sus reglas críticas quedaron sin medir. Una respuesta que llega al tope de salida (`truncated`) también cuenta como sin terminar: si vuelve a pasar, ver "Respuestas simples".
- **El resto, 90 % o más en cada regla**, no en el total (así una regla con pocos chequeos, como la cortesía, no queda tapada por la decisión, que se mide en todos): la decisión (texto, texto fijo, lista de marcas, motos de una marca con su marca o traspaso con su motivo), el `product` cuando el caso lo pide (los casos sin stock: el nombre exacto de la moto que el modelo pasa con `out_of_stock`), si buscó o no cuando el caso lo dice (`searched`), los datos que la respuesta debe mencionar, la cortesía de 5 palabras o menos antes del dato y no devolver la pregunta ("¿y tú?").

Dos límites a tener en cuenta:

- `no_amount` usa el mismo filtro que el asistente en producción, así que un monto que el filtro no reconoce (p. ej. escrito en letras) tampoco lo detecta el banco.
- La cortesía son las palabras antes del primer dato. Si va en su propia frase, termina donde termina esa frase ("¡Muy bien, gracias! Sí, tenemos la…" son 3 palabras); si va en la misma frase que el dato, cuenta todo lo anterior al dato. Si la respuesta no trae el dato, no se mide (ya falla `mentions`).

### Comparar antes y después

```bash
npm -C apps/api run bank:compare -- before after
```

Lista los casos cuya decisión o reglas fallidas cambiaron, y los que están en una sola corrida. Una respuesta redactada distinto que pasa las mismas reglas no cuenta como cambio. Acepta el nombre de una corrida en `runs/` o la ruta a un `.json`. Avisa si las dos corridas usaron modelos distintos o una se hizo con `--long`.

Cuando un cambio se publica, su corrida pasa a ser el nuevo `runs/before.json`.

### Agregar un caso

Agregar una entrada a `BANK_CASES` en `cases.ts`, con un `id` nuevo y estable:

```ts
{
  id: 'store-hours-sunday',
  description: 'Pregunta si abren el domingo',
  turns: [{ role: 'user', content: '¿Abren el domingo en Caracas?' }],
  expected: { kind: 'answer', mentions: ['Sede Caracas'] },
}
```

- `expected`: `{ kind: 'answer', mentions? }`, `{ kind: 'fixed', reply: 'greeting' | 'closing' | 'pricing' }` (`greeting` es la bienvenida: `greeting_only`), `{ kind: 'show_catalog' }`, `{ kind: 'show_brand', brand }` (la marca sin importar mayúsculas ni tildes), `{ kind: 'not_a_motorcycle' }` o `{ kind: 'handoff', reason }`; `product` (nombre exacto) cuando la herramienta deba nombrar la moto (`out_of_stock` o `pricing`), o `null` cuando no deba nombrar ninguna (precios en general o de varias motos).
- `customerName`: el nombre que el cliente da en la conversación; la respuesta no debe usarlo.
- `smallTalk: true`: es solo un saludo, una charla o un agradecimiento; traspasarlo es una falla crítica.
- `courtesy: true`: el cliente pregunta cómo está el asistente; lleva `mentions`, porque la cortesía es lo que va antes del dato.
- `searched: true | false`: si el modelo debe buscar antes de decidir (regla `searched`). Todo caso `data_not_found` lo lleva: `true` para una moto no encontrada (con la búsqueda, el sistema pide la marca antes de traspasar) y `false` para un dato de sedes (sin búsqueda, el sistema manda la lista de sedes).

Un caso que el modelo decidió mal en producción entra **reescrito**: otro nombre, otros datos, solo la forma de la pregunta. Si necesita un producto o una sede que no están, se agregan en `fixtures.ts` (y se vuelve a correr el "antes", porque cambian las instrucciones).
