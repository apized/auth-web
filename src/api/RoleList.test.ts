import { listRoles } from './RoleList';
import { Operation, SortDirection } from './Search';

const mockNotify = jest.fn();
jest.mock('./Api', () => ({ serviceRegistry: { auth: 'https://auth.example.test' }, observeProblem: (problem: unknown) => mockNotify(problem) }));

test('requests a credentialed role page with mapped search and sort', async () => {
  const page = { content: [{ id: '1', name: 'Admin' }], page: 2, pageSize: 5, total: 1, totalPages: 1 };
  const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify(page) });
  global.fetch = fetchMock;
  expect(await listRoles({ page: 2, pageSize: 5, search: [{ field: 'name', op: Operation.Like, value: 'Admin' }], sort: [{ field: 'createdAt', direction: SortDirection.Desc }] })).toEqual(page);
  const [url, options] = fetchMock.mock.calls[0];
  const parsed = new URL(url);
  expect(parsed.pathname).toBe('/roles');
  expect(parsed.searchParams.get('search')).toBe('name~=Admin');
  expect(parsed.searchParams.get('sort')).toBe('createdAt<');
  expect(parsed.searchParams.get('page')).toBe('2');
  expect(options.credentials).toBe('include');
});

test('notifies authorization failures and propagates them', async () => {
  const body = { errors: [{ message: 'Not allowed to list roles' }] };
  global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403, text: async () => JSON.stringify(body) });
  await expect(listRoles({})).rejects.toMatchObject({ status: 403, body });
  expect(mockNotify).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }));
});

test('rejects unsupported search values before issuing a request', async () => {
  const fetchMock = jest.fn();
  global.fetch = fetchMock;
  await expect(listRoles({ search: [{ field: 'name', op: Operation.Like, value: 'Admin!' }] })).rejects.toThrow('This search client does not accept');
  expect(fetchMock).not.toHaveBeenCalled();
});

test('propagates network errors', async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  await expect(listRoles({})).rejects.toThrow('offline');
});
