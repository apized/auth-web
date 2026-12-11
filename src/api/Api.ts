/* eslint-disable @typescript-eslint/no-unused-vars */
import { AuthUser } from './models/Auth';
import { Model, UUID } from './models/Base';
import { SearchTerm, SortDirection, SortTerm } from './Search';
import { EventBus } from "../lib/bus/EventBus";
import { ApiError as ClientApiError, ApiProblem, apiProblem, createClient, SearchOperator } from '@apized/client';

const eventBus = new EventBus();

export const serviceRegistry: { [key: string]: string } = {
  auth: window._env_?.AUTH_SERVER_URL || 'https://auth-server.local.mooglest.com',
};

export enum Service {
  Auth = 'auth',
}

export type ApizedAuditEntry = {
  action?: string;
  by?: AuthUser | UUID;
  payload: { [key: string]: unknown };
  reason?: string;
  target?: UUID;
  timestamp?: number;
  transactionId?: UUID;
  type?: string;
} & Model;

export type ApizedDefinition<T extends Model> = {
  path: string;
  service: Service;
};

export type Page<T extends Model> = {
  content: T[];
  total: number;
  totalPages: number;
};

export type ApiError = {
  errors: { message: string }[];
};

export type RequestParams<T extends Model> = {
  fields?: string[];
  headers?: Record<string, string>;
  onError?: (error: string) => void;
};

export type CreateParams<T extends Model> = {
  obj: T;
} & RequestParams<T>;

export type GetParams<T extends Model> = {
  id?: string;
  path?: string;
} & RequestParams<T>;

export type ListParams<T extends Model> = {
  page?: number;
  pageSize?: number;
  search?: SearchTerm[];
  sort?: SortTerm[];
} & RequestParams<T>;

export type UpdateParams<T extends Model> = {
  id: string;
  obj: T;
} & RequestParams<T>;

export type RemoveParams<T extends Model> = {
  id: string;
} & RequestParams<T>;

interface Api<T extends Model> {
  create(params: CreateParams<T>): Promise<T>;

  get(params: GetParams<T>): Promise<T>;

  list(params: ListParams<T>): Promise<Page<T>>;

  remove(params: RemoveParams<T>): Promise<void>;

  update(params: UpdateParams<T>): Promise<T>;
}

export type ApizedContext = {
  [key: string]: Model | string | undefined;
} & {
  token?: string;
};

export const observeProblem = (problem: ApiProblem) => {
  if (problem.status === 401) eventBus.dispatch('user-refetch');
};

const responseHandler = async <T extends Model | Page<Model>>(
  response: Response,
  onSuccess?: (obj: T) => void,
  onError?: (error: unknown) => void,
) => {
  const json = await response.json();

  if (Math.floor(response.status / 100) === 2) {
    if (onSuccess) {
      onSuccess(json);
    }
    return json;
  }

  const error = new ClientApiError(response.status, json, response);
  observeProblem(apiProblem(error));

  if (onError) {
    onError(error);
  }

  return null;
};

const errorHandler = (
  reject: (error: any) => void,
  onError?: (error: string) => void,
) => {
  return onError
    ? (error: any): void => {
      onError(apiProblem(error).message);
      reject(error);
    }
    : reject;
};

const apiFor = <T extends Model>(
  type: ApizedDefinition<T>,
  context: ApizedContext = {},
): Api<T> => {
  const server = serviceRegistry[type.service.valueOf()];

  const endpoint = ({
    fields,
    id,
    sort,
    search,
    page,
    pageSize,
    path,
  }: {
    fields?: string[];
    id?: string;
    page?: number;
    pageSize?: number;
    path?: string;
    search?: SearchTerm[];
    sort?: SortTerm[];
  }): string => {
    let result = server;
    const params: { [key: string]: string } = {};
    // while (type.scope) {}
    result = `${result}${path || type.path}`;

    result?.match(/(?<=\[).*?(?=])/g)?.forEach((p) => {
      const model = context[p] as Model;
      if (model && model.id) {
        result = result.replace(new RegExp(`\\[${p}\\]`), model.id);
      } else if (context[p]) {
        result = result.replace(new RegExp(`\\[${p}\\]`), context[p] as string);
      }
    });

    if (id) {
      result = `${result}/${id}`;
    }

    if (page) {
      params.page = `${page}`;
    }

    if (pageSize) {
      params.pageSize = `${pageSize}`;
    }

    if (fields) {
      params.fields = fields.join(',');
    }

    if (search) {
      params.search = search
        .map(
          (t) =>
            `${t.field?.trim()}${t.op}${t.value === undefined ? '' : t.value}`,
        )
        .join(',');
    }

    if (sort) {
      params.sort = sort
        .map(
          (t) =>
            `${t.field?.trim()}${t.direction === SortDirection.Asc ? '>' : '<'}`,
        )
        .join(',');
    }

    if (Object.keys(params).length) {
      result = `${result}?${Object.keys(params)
        .map((k) => `${k}=${params[k]}`)
        .join('&')}`;
    }

    return result;
  };

  let defaultHeaders: Record<string, string> = {
    'content-type': 'application/json',
  };

  if (context.token) {
    defaultHeaders = {
      ...defaultHeaders,
      Authorization: `Bearer ${context.token}`,
    };
  }

  const list = async ({
    page = 0,
    pageSize = 10,
    search,
    sort,
    fields,
    headers = {},
    onError,
  }: ListParams<T>): Promise<Page<T>> => {
    return new Promise<Page<T>>((resolve, reject) => {
      fetch(`${endpoint({ fields, page, pageSize, search, sort })}`, {
        credentials: 'include',
        headers: {
          ...defaultHeaders,
          ...headers,
        },
        method: 'GET',
      })
        .then((r) =>
          responseHandler<Page<T>>(r, resolve, errorHandler(reject, onError)),
        )
        .catch(errorHandler(reject, onError));
    });
  };

  // Nested search remains on the legacy transport until the server supports it safely.
  const clientFor = (path = type.path) => {
    const scope: Record<string, string> = {};
    for (const [key, value] of Object.entries(context)) {
      if (key !== 'token' && value) scope[key] = typeof value === 'string' ? value : value.id || '';
    }
    const client = createClient({ baseUrl: server, credentials: 'include', headers: defaultHeaders, onProblem: observeProblem });
    return { resource: client.resource<T>(path, scope), endpoint: client.endpoint(path, scope) };
  };
  const compatible = async <R>(request: () => Promise<R>, onError?: (error: string) => void): Promise<R> => {
    try {
      return await request();
    } catch (error) {
      if (onError) onError(apiProblem(error).message);
      throw error;
    }
  };
  return {
    create: (params) => compatible(() => clientFor().resource.create(params.obj, params), params.onError),
    get: (params) => compatible(() => params.id ? clientFor(params.path).resource.get(params.id, params) : clientFor(params.path).endpoint.request<T>('GET', { headers: params.headers, query: params.fields ? { fields: params.fields.join(',') } : undefined }), params.onError),
    list: (params) => !!params.search?.some(term => term.field?.includes('.')) ? list(params) : compatible(() => clientFor().resource.list({
      ...params,
      page: params.page || undefined,
      pageSize: params.pageSize || 10,
      search: params.search?.map(term => ({ field: term.field || '', operator: term.op as SearchOperator, value: term.value })),
      sort: params.sort?.map(term => ({ field: term.field || '', direction: term.direction === SortDirection.Asc ? 'asc' : 'desc' })),
    }), params.onError),
    update: (params) => compatible(() => clientFor().resource.update(params.id, params.obj, params), params.onError),
    remove: (params) => compatible(() => params.id ? clientFor().resource.remove(params.id, params) : clientFor().endpoint.request('DELETE', { headers: params.headers, response: 'none' }), params.onError),
  };
};
export default apiFor;
