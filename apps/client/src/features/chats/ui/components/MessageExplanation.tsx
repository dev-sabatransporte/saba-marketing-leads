'use client';

import { Skeleton } from '@repo/ui/components/skeleton';
import React from 'react';
import { useMessageExplanation } from '../../application/queries/useMessageExplanation.query';
import {
  deciderLabel,
  FELL_BACK_TO_TEXT_LABEL,
  fixedTextLabel,
  outcomeLabel,
  resultsLabel,
} from '../../domain/messageExplanation.model';

/** What the assistant searched, found and decided for one of its messages. */
export function MessageExplanation({
  messageId,
}: {
  messageId: string;
}): React.JSX.Element {
  const { data, isPending, error } = useMessageExplanation(messageId);

  return (
    <div className="mt-2 border-current/20 border-t pt-2 text-xs">
      {isPending && <Skeleton className="h-8 w-48" />}
      {error && <p role="alert">{error.message}</p>}
      {data && (
        <div className="flex flex-col gap-1">
          {data.searches.length ? (
            <ul className="flex flex-col gap-0.5">
              {data.searches.map((search, index) => (
                // A turn may repeat a search; the list never reorders.
                <li key={index} className="flex flex-wrap gap-x-2">
                  <span>Buscó productos: «{search.query}»</span>
                  <span className="opacity-70">
                    {resultsLabel(search.resultCount)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            // Stores and hours travel in its instructions, not as a search:
            // an answer of its own without searches could only use them.
            !data.handoffReason &&
            !data.fixedText && (
              <p>Usó la información de sedes y horarios que tiene cargada.</p>
            )
          )}
          {data.fixedText && <p>{fixedTextLabel(data.fixedText)}</p>}
          {data.decidedBy && <p>{deciderLabel(data.decidedBy)}</p>}
          {data.fellBackToText && <p>{FELL_BACK_TO_TEXT_LABEL}</p>}
          <p className="font-medium">{outcomeLabel(data)}</p>
        </div>
      )}
    </div>
  );
}
