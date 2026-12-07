import { memo } from 'react';

import type { ApiErrorView } from '../api/api-error.js';

interface ErrorNoticeProps {
  readonly error: ApiErrorView;
}

export const ErrorNotice = memo(function ErrorNotice({ error }: ErrorNoticeProps) {
  return (
    <div className="notice" role="alert">
      <strong>{error.code}</strong> — {error.message}
    </div>
  );
});
