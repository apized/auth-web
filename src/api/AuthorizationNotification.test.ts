import apiFor, { Service } from './Api';

const { mockDispatch } = vi.hoisted(() => ({ mockDispatch: vi.fn() }));
// The runtime configuration has to exist before ./Api resolves its auth server address.
vi.hoisted(() => { window._env_ = { AUTH_SERVER_URL: 'https://auth.example.test' }; });
vi.mock('../lib/bus/EventBus', () => ({ EventBus: class { dispatch = mockDispatch; } }));

test('only a 401 triggers user refetch, regardless of message', async () => {
  const api = apiFor({ service: Service.Auth, path: '/roles' });
  for (const status of [403, 401]) {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status, text: async () => JSON.stringify({ errors: [{ message: 'Not allowed' }] }) });
    await expect(api.get({ id: 'one' })).rejects.toMatchObject({ status });
  }
  expect(mockDispatch).toHaveBeenCalledTimes(1);
  expect(mockDispatch).toHaveBeenCalledWith('user-refetch');
});
