import { createClient } from '@apized/client';
import { Page, serviceRegistry, observeProblem } from './Api';
import { Model } from './models/Base';

export type ApiKey = { name: string } & Model;
export type CreatedApiKey = ApiKey & { key: string };

const request = async <T>(path: string, method: 'GET' | 'POST' | 'DELETE', options: { body?: unknown; query?: Record<string, string>; scope?: Record<string, string> } = {}): Promise<T> => {
  return createClient({ baseUrl: serviceRegistry.auth, credentials: 'include', onProblem: observeProblem }).endpoint(path, options.scope).request<T>(method, { body: options.body, query: options.query });
};

export const listApiKeys = (userId: string): Promise<Page<ApiKey>> =>
  request('/apiKeys', 'GET', { query: { search: `userId=${userId}` } });
export const createApiKey = (name: string, targetUserId?: string): Promise<CreatedApiKey> =>
  targetUserId ? request('/users/[user]/apiKeys', 'POST', { scope: { user: targetUserId }, body: { name } }) : request('/apiKeys', 'POST', { body: { name } });
export const revokeApiKey = (id: string): Promise<ApiKey> => request('/apiKeys/[id]', 'DELETE', { scope: { id } });
