import React from 'react';
import type { Mock } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import ApiKeyManager from './ApiKeyManager';
import { listApiKeys } from '../api/ApiKeys';

vi.mock('../api/ApiKeys', () => ({ listApiKeys: vi.fn(), createApiKey: vi.fn(), revokeApiKey: vi.fn() }));
vi.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: mockEnqueueSnackbar }) }));
const mockEnqueueSnackbar = vi.fn();
const mockListApiKeys = listApiKeys as Mock;

test('loads the selected user’s keys and reloads when the selected user changes', async () => {
  mockListApiKeys.mockImplementation(async (userId: string) => ({ content: [{ id: userId, name: `${userId} key` }] }));
  const { rerender } = render(<ApiKeyManager userId="alice" canCreate={false} isOwnPage={false}/>);
  expect(await screen.findByText('alice key')).toBeTruthy();
  rerender(<ApiKeyManager userId="bob" canCreate={false} isOwnPage={false}/>);
  expect(await screen.findByText('bob key')).toBeTruthy();
  expect(screen.queryByText('alice key')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Create API key' })).toBeNull();
  await waitFor(() => expect(mockListApiKeys).toHaveBeenCalledWith('bob'));
});
