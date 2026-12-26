import { __test__, authenticateWithPasskey, registerPasskey } from './Passkeys';

test('base64url values round-trip to and from WebAuthn bytes', () => {
  const bytes = new Uint8Array([ 0, 1, 2, 250, 251, 252 ]);
  const encoded = __test__.uint8ArrayToBase64Url(bytes);
  expect(encoded).toBe('AAEC-vv8');
  expect(Array.from(__test__.base64UrlToUint8Array(encoded))).toEqual(Array.from(bytes));
});

test('decodes WebAuthn options only for binary challenge and credential IDs', () => {
  const result = __test__.decodeOptions({
    challenge: 'AQID',
    user: { id: 'BAUG', name: 'user@example.com' },
    allowCredentials: [ { id: 'BwgJ', type: 'public-key' } ],
    timeout: 30000,
  }) as { challenge: Uint8Array; user: { id: Uint8Array; name: string }; allowCredentials: { id: Uint8Array }[]; timeout: number };
  expect(Array.from(result.challenge)).toEqual([ 1, 2, 3 ]);
  expect(Array.from(result.user.id)).toEqual([ 4, 5, 6 ]);
  expect(Array.from(result.allowCredentials[0].id)).toEqual([ 7, 8, 9 ]);
  expect(result.timeout).toBe(30000);
});

test('requests a discoverable authentication challenge with an empty JSON body', async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: false,
    status: 400,
    text: async () => JSON.stringify({ message: 'test challenge rejected' }),
  });
  const originalFetch = global.fetch;
  global.fetch = fetchMock;
  try {
    await expect(authenticateWithPasskey()).rejects.toMatchObject({ status: 400, body: { message: 'test challenge rejected' } });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/passkeys/challenges/authentication' }),
      expect.objectContaining({
        body: '{}',
        credentials: 'include',
        headers: expect.any(Headers),
        method: 'POST',
      }),
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test('reports the server error when the registration challenge has no WebAuthn options', async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ challengeId: '2252b82c-330c-423a-9612-668397c88076', options: {} }),
  });
  const create = vi.fn();
  Object.defineProperty(navigator, 'credentials', { value: { create, get: vi.fn() }, configurable: true });
  const originalFetch = global.fetch;
  global.fetch = fetchMock;
  try {
    await expect(registerPasskey()).rejects.toThrow(
      'incomplete passkey registration challenge (missing: challenge, rp, user, pubKeyCredParams)',
    );
    expect(create).not.toHaveBeenCalled();
  } finally {
    global.fetch = originalFetch;
  }
});

test('reports the server error when the authentication challenge has no challenge value', async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ challengeId: 'abc', options: {} }),
  });
  const get = vi.fn();
  Object.defineProperty(navigator, 'credentials', { value: { create: vi.fn(), get }, configurable: true });
  const originalFetch = global.fetch;
  global.fetch = fetchMock;
  try {
    await expect(authenticateWithPasskey()).rejects.toThrow(
      'incomplete passkey authentication challenge (missing: challenge)',
    );
    expect(get).not.toHaveBeenCalled();
  } finally {
    global.fetch = originalFetch;
  }
});
