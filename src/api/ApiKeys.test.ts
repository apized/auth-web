import { listApiKeys, createApiKey, revokeApiKey } from './ApiKeys';

vi.mock('./Api', () => ({ observeProblem: vi.fn(), serviceRegistry: { auth: 'https://auth.example' } }));

test('requests only keys owned by the selected user', async () => {
  const originalFetch = global.fetch;
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => JSON.stringify({ content: [] }) });
  global.fetch = fetchMock;
  try {
    await listApiKeys('user-123');
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/apiKeys');
    expect(url.searchParams.get('search')).toBe('userId=user-123');
  } finally {
    global.fetch = originalFetch;
  }
});

test('creates a key for the selected user using the administrative endpoint', async () => {
  const originalFetch = global.fetch;
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, text: async () => JSON.stringify({ id: 'key-1', name: 'work', key: 'secret' }) });
  global.fetch = fetchMock;
  try {
    await createApiKey('work', 'user-123');
    expect(fetchMock).toHaveBeenCalledWith(expect.objectContaining({ href: 'https://auth.example/users/user-123/apiKeys' }), expect.objectContaining({
      method: 'POST', credentials: 'include', body: JSON.stringify({ name: 'work' }),
    }));
  } finally {
    global.fetch = originalFetch;
  }
});
