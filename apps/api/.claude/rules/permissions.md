# Permisos

Los permisos los **otorga Saba** y los **hace cumplir esta API**. Saba los deriva de su catálogo de permisos ("Accesos"), asignados por rol o como excepción por persona (un `deny` por persona gana al rol), y solo a usuarios con rol de staff. Hoy hay siete:

- `collections:access`, de la clave `marketing_leads.collections.access`: acceso al apartado de **Cobranza**. Solo, sin el permiso de ningún canal, abre los envíos de un cliente en los tres canales (`/collections/reminders/applications/:applicationId/sends`) y las cifras de hoy (`/collections/reminders/today`), igual que en Saba.
- `collections:sms_reminders`, de la clave `marketing_leads.collections.sms_reminders`: solo cuenta junto con `collections:access` y solo controla los recordatorios de pago por SMS (`/collections/reminders/sms`).
- `collections:email_reminders`, de la clave `marketing_leads.collections.email_reminders`: igual, para los recordatorios por email (`/collections/reminders/email`).
- `collections:push_reminders`, de la clave `marketing_leads.collections.push_reminders`: igual, para los recordatorios por push (`/collections/reminders/push`).
- `collections:bulk_sms`, de la clave `marketing_leads.collections.bulk_sms`: solo cuenta junto con `collections:access` y solo controla iniciar un SMS masivo (`POST /collections/bulk-sms/campaigns`). La vista previa y las campañas (`/collections/bulk-sms`) piden solo `collections:access`.
- `marketing:access`, de la clave `marketing_leads.panel.access`: acceso al apartado de **Mercadeo** (chats, leads y asistente).
- `assistant:manage`, de la clave `marketing_leads.assistant.manage`: solo cuenta junto con `marketing:access` (sola no deja entrar) y solo controla los ajustes globales del asistente de WhatsApp (interruptor y límites, `/assistant/settings`) y su resumen semanal.

`collections:access` y `marketing:access` son **permisos de apartado**: con cualquiera de ellos se inicia sesión (eso lo decide Saba en login, refresh y `GET /api/marketing/session`), pero cada ruta sigue exigiendo el de su apartado. Quien entra solo con Cobranza recibe 403 en chats, leads y asistente. El catálogo vive en `packages/schemas` (`PERMISSIONS`); un permiso que Saba mande y este repo no conozca se ignora.

Nunca se decide un permiso en el frontend: la API le informa sus permisos efectivos (`GET /me`) solo para que pinte la interfaz, y no confía en lo que el cliente diga.

Nomenclatura: `<recurso>:<accion>` — p. ej. `report:view`, `document:download`, `document:view_confidential`.

## Cómo se usa

`PermissionsGuard` es global (`modules/auth`) y corre después del `AuthGuard`, sobre el usuario que este dejó en la petición:

```typescript
@RequirePermissions({ permissions: ['marketing:access'] })
@RequirePermissions({ operator: 'OR', permissions: ['report:view', 'queue:review'] })
```

Va en el controller o en el método (el del método reemplaza al del controller). Una ruta sin `@RequirePermissions` solo exige sesión. El rechazo es `AUTH_PERMISSION_DENIED` (403), explicable.

Para lógica condicional dentro del controller —filtrar resultados por lo que el usuario alcanza— se usa `@CurrentUser().permissions`, ya resuelto, sin consulta extra.

## Dos cosas fáciles de romper

- **Permisos independientes no forman jerarquía.** Si dos permisos protegen dos dimensiones distintas de un recurso, tener uno no da acceso al otro; un recurso marcado con los dos exige los dos. No asumas "el más restrictivo".
- **Los permisos no viajan en el token.** Se resuelven en Saba (`GET /api/marketing/session`) y esta API los cachea **30 s** por proceso (`InMemorySessionCache`, clave = hash del token). Quitarle un permiso a alguien con sesión abierta aplica como mucho en ese plazo, sin cerrar la sesión; un logout borra la entrada al instante. No subir ese TTL sin pensarlo: es la ventana en la que un acceso revocado sigue funcionando.
