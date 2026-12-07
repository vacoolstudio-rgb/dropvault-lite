import { loginBodySchema, sessionResponseSchema } from '@dropvault/contracts';

import { zodDto } from '../../../../shared/http/zod-dto.js';

export class LoginDto extends zodDto(loginBodySchema) {}
export class SessionResponseDto extends zodDto(sessionResponseSchema) {}
