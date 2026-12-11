import { createClient, SearchOperator } from '@apized/client';
import { ListParams, observeProblem, serviceRegistry } from './Api';
import { AuthRole } from './models/Auth';
import { authRoleResource } from './generated';

export class RoleSearchValueError extends Error {
  constructor() {
    super('This search client does not accept empty values or the characters , ! = ~ < >. Please change the search value.');
  }
}

export const listRoles = (params: ListParams<AuthRole>) => {
  if (params.search?.some(term => typeof term.value === 'string' && (!term.value || /[,!=~<>]/.test(term.value)))) {
    return Promise.reject(new RoleSearchValueError());
  }
  const client = createClient({ baseUrl: serviceRegistry.auth, credentials: 'include', onProblem: observeProblem });
  return client.resource(authRoleResource).list<AuthRole>({
    page: params.page,
    pageSize: params.pageSize,
    fields: params.fields,
    search: params.search?.map(term => ({ field: term.field || '', operator: term.op as SearchOperator, value: term.value })),
    sort: params.sort?.map(term => ({ field: term.field || '', direction: term.direction || 'asc' })),
  });
};
