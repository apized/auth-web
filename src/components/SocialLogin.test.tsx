import React from 'react';
import { render, waitFor } from '@testing-library/react';
import SocialLogin from './SocialLogin';
jest.mock('../api/Api', () => ({ serviceRegistry: { auth: 'https://auth.example' } }));

test('sends OAuth code as a separate encoded query parameter', async () => {
  window.history.replaceState({}, '', '/auth/login/example?code=a%2Bb%26c');
  const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => '{}' });
  global.fetch = fetchMock;
  const close = jest.spyOn(window, 'close').mockImplementation(() => {});
  render(<SocialLogin/>);
  await waitFor(() => expect(close).toHaveBeenCalled());
  const [url, options] = fetchMock.mock.calls[0];
  const parsed = new URL(String(url));
  expect(parsed.pathname).toBe('/tokens/oauth/example');
  expect(parsed.searchParams.get('code')).toBe('a+b&c');
  expect(options.credentials).toBe('include');
  close.mockRestore();
});
