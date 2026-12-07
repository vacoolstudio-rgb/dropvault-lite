// Must be rejected: application -> fastify (external package).
import { fastify } from 'fastify';

export const probe = [fastify];
