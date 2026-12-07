import { memo } from 'react';

import type { RequestFailure } from '../api/api-error.js';

interface ErrorNoticeProps {
  readonly error: RequestFailure;
}

// Branches on the code only; the message is shown as the server wrote it.
function ErrorNoticeView({ error }: ErrorNoticeProps) {
  const hint = error.code === 'CONTRACT_MISMATCH' ? ' The page kept its last good data.' : '';
  return (
    <div className="notice" role="alert">
      <strong>{error.code}</strong> — {error.message}
      {hint}
    </div>
  );
}

export const ErrorNotice = memo(ErrorNoticeView);
