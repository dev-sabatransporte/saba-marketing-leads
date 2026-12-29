export const bulkSmsMessages = {
  BULK_SMS_UNAVAILABLE:
    'Los SMS masivos no están disponibles en este momento. Intenta de nuevo en unos segundos.',
  BULK_SMS_SESSION_NOT_RECOGNIZED:
    'Saba no reconoció tu sesión. Cierra sesión y vuelve a entrar; si sigue pasando, avisa al equipo.',
  BULK_SMS_FORBIDDEN:
    'Tu usuario no tiene acceso a los SMS masivos. Pide que te den el permiso en la sección de permisos de Saba.',
  BULK_SMS_CAMPAIGN_NOT_FOUND: 'Esa campaña no existe en Saba.',
  BULK_SMS_REJECTED: 'Saba no aceptó la solicitud. Revisa el texto.',
  BULK_SMS_WITHOUT_RECIPIENTS:
    'No hay clientes con moto entregada a quienes enviar el SMS.',
  BULK_SMS_START_UNCONFIRMED:
    'Saba no confirmó el envío y pudo haber empezado.',
} as const;
