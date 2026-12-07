import { createAction } from '@reduxjs/toolkit';

// Raised by baseQuery on 401; the auth slice and the store listener react to it.
export const sessionExpired = createAction('session/expired');
