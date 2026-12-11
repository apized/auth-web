export {};
const mockDispatch = jest.fn();
jest.mock('../lib/bus/EventBus', () => ({ EventBus: jest.fn().mockImplementation(() => ({ dispatch: mockDispatch })) }));

beforeAll(() => { window._env_ = { AUTH_SERVER_URL: 'https://auth.example.test' }; });

test('only a 401 triggers user refetch, regardless of message', async () => {
  const { default: apiFor, Service } = require('./Api');
  const api = apiFor({ service: Service.Auth, path: '/roles' });
  for (const status of [403, 401]) {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status, text: async () => JSON.stringify({ errors: [{ message: 'Not allowed' }] }) });
    await expect(api.get({ id: 'one' })).rejects.toMatchObject({ status });
  }
  expect(mockDispatch).toHaveBeenCalledTimes(1);
  expect(mockDispatch).toHaveBeenCalledWith('user-refetch');
});
