import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import ApiKeyManager from './ApiKeyManager';
import { listApiKeys } from '../api/ApiKeys';

jest.mock('../api/ApiKeys', () => ({ listApiKeys: jest.fn(), createApiKey: jest.fn(), revokeApiKey: jest.fn() }));
jest.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: mockEnqueueSnackbar }) }));
const mockEnqueueSnackbar = jest.fn();
const mockListApiKeys = listApiKeys as jest.Mock;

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
