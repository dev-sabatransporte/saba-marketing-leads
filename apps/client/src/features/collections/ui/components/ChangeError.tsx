import React from 'react';

/** Why a change was not saved, next to the control that made it. */
export function ChangeError({
  error,
}: {
  error: Error | null;
}): React.JSX.Element | null {
  if (!error) return null;
  return (
    <p role="alert" className="text-destructive text-sm">
      {error.message || 'No se pudo guardar el cambio.'}
    </p>
  );
}
