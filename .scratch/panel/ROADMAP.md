# Roadmap — Panel Saba: Cobranza y Mercadeo

Decisiones cerradas en el grilling del 2026-12-16 (pedido del líder técnico). Lenguaje en `CONTEXT.md`.
Reemplaza el alcance del mapa #55 (cerrado sin resolver), con un cambio: **el WhatsApp de cobranza no usa el número de Mercadeo**, sigue por Periskope.

## Decisiones

| Tema | Decisión |
|---|---|
| Producto | Un solo repo y un solo **Panel** con dos **Apartados**: Cobranza y Mercadeo. Un login. |
| Permisos | Dos permisos generales nuevos en la **sección de permisos de Saba** (catálogo por rol): acceso a Cobranza y acceso a Mercadeo. Con uno basta para entrar; con los dos se ven los dos. Los permisos finos se crean a medida que haga falta. |
| Migración de Mercadeo | `has_marketing_access` y `can_manage_assistant` pasan al catálogo de permisos de Saba; migración que se lo asigna a quien hoy tiene la casilla. Las casillas se quitan después. |
| SMS masivo | Trae su propio permiso desde el primer ticket (hoy solo dev en Saba): manda a cientos de clientes, cuesta y no se deshace. |
| Inicio | Página de inicio tras el login: una tarjeta por apartado accesible, con pocos indicadores. Los KPIs se suman con el tiempo. |
| Recordatorios de pago | Se mueven las **pantallas** (canales, reglas y hora, plantillas, historial). El **envío** sigue en Saba (cron + Massiva, Resend, Expo). El panel los lee y edita vía API → endpoints nuevos de Saba; nunca Supabase directo. Las pantallas viejas de Saba se apagan cuando el panel esté probado. |
| Llamadas | Es la gestión de cobranza de Saba (casos, llamadas, promesas de pago). Épica propia. |
| WhatsApp de cobranza | Sigue por Periskope, separado del número de Mercadeo. |
| Canales de Mercadeo | Una sola bandeja de chats; cada chat dice su canal. Instagram y TikTok van casi al final; TikTok solo tras investigar si Saba puede usar su API. |
| Asistente interno | IA de solo lectura para preguntas sobre el negocio. Última épica. Cómo accede a los datos (base de solo lectura vs herramientas sobre endpoints de Saba) se decide con un ADR al arrancarla. |

## Qué ya existe (se reubica, no se rehace)

| Pieza | Estado | Va en |
|---|---|---|
| Login, sesión, `AuthGuard`/`PermissionsGuard`, BFF con cookies | Hecho | Épica 0 (se amplía a dos permisos) |
| Chats de WhatsApp (webhook, envío, medios, asignación, ventana 24 h) | Hecho | Mercadeo · Chats |
| Asistente de WhatsApp (debounce, traspaso, topes, ajustes, resumen semanal, "¿por qué?") | Hecho | Mercadeo · Chats / Ajustes |
| Asistente más amigable (#54) | En curso | Mercadeo · Chats |
| Búsqueda de cliente de Saba por teléfono al abrir un chat | Hecho | Mercadeo · Chats |
| Leads (CRUD, origen libre) | Hecho | Mercadeo · Leads |
| Resumen semanal del asistente | Hecho | Tarjeta de Mercadeo en Inicio |
| Atribución por enlace y ROI por canal | Existe **en Saba** (`/admin/marketing/roi`) | Insumo del Asistente interno |
| Recordatorios de cobranza (SMS, email, push) y SMS masivo | Existe **en Saba** | Épicas 1 y 2 |
| Casos, llamadas y promesas de cobranza | Existe **en Saba** | Épica 4 |

## Épicas, en orden

| # | Épica | Incluye | Depende de |
|---|---|---|---|
| 0 | **Base del panel** (#70) | Permisos de Cobranza y Mercadeo en el catálogo de Saba + migración de las casillas; entrar con cualquiera; navegación por apartado; Inicio con tarjetas (Mercadeo usa lo que ya existe). | — |
| 1 | **Cobranza · Recordatorios de pago** (#75) | Endpoints en Saba (canales, reglas, plantillas, historial); pantallas SMS, email y push; tarjeta de Cobranza en Inicio (enviados y fallidos de hoy); apagar pantallas viejas de Saba. | 0 |
| 2 | **Cobranza · SMS masivo** (#84) | Permiso propio; vista previa y envío vía Saba. | 0 |
| 3 | **Mercadeo · Vínculo con clientes** | La reubicación de chats, asistente, leads y ajustes bajo Mercadeo se hace en #73. Queda: vínculo manual chat → cliente de Saba (guarda el canal de origen para el Asistente interno). | 0 |
| 4 | **Cobranza · Llamadas** | Casos, llamadas y promesas traídos desde Saba. Necesita su propio grilling. | 0 |
| 5 | **Mercadeo · Bandeja multicanal** | Chats multicanal; Instagram; investigación de TikTok. | 3, conexión con Meta |
| 6 | **Asistente interno** | ADR de acceso a datos; preguntas en lenguaje natural. | todo lo anterior |

Las épicas 0–2 tienen tickets publicados (abajo). La 3 casi (falta definir el vínculo manual). La 4, 5 y 6 necesitan su propio grilling antes de partirse en tickets.

## Tocar en Saba

Cada épica de Cobranza necesita endpoints nuevos en Saba (`/api/marketing/*` o un prefijo neutro), con la service key. Esos tickets se publican con prefijo `[Saba]`, como #34 y #39.

## Tickets publicados (2026-12-16)

**Épica 0 · Base del panel** — #70
- #71 [Saba] Permisos del panel en el catálogo de permisos
- #72 El panel deja entrar con acceso a Cobranza o a Mercadeo ← #71
- #73 Navegación por apartado: Cobranza y Mercadeo ← #72
- #74 Inicio con una tarjeta por apartado ← #73

**Épica 1 · Cobranza · Recordatorios de pago** — #75
- #76 [Saba] Endpoints de configuración de recordatorios de pago ← #71
- #77 [Saba] Endpoints de historial y próximos recordatorios ← #71
- #78 Recordatorios por SMS en Cobranza ← #76, #73
- #79 Recordatorios por email en Cobranza ← #78
- #80 Recordatorios por push en Cobranza ← #78
- #81 Historial y próximos recordatorios en Cobranza ← #77, #78
- #82 Indicadores de recordatorios en la tarjeta de Cobranza ← #77, #74
- #83 [Saba] Apagar las pantallas viejas de recordatorios ← #78, #79, #80, #81

**Épica 2 · Cobranza · SMS masivo** — #84
- #85 [Saba] Permiso y endpoints de SMS masivo para el panel ← #71
- #86 SMS masivo en Cobranza ← #85, #73
