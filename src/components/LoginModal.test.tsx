import React from 'react';
import { render, screen } from '@testing-library/react';
import LoginModal from './LoginModal';

const mockUseApiList = jest.fn();
jest.mock('../api/ApiHooks', () => ({ useApiList: (...args: unknown[]) => mockUseApiList(...args) }));
jest.mock('../api/Api', () => ({
  __esModule: true,
  default: () => ({ create: jest.fn().mockResolvedValue({}) }),
  serviceRegistry: { auth: 'https://auth.example.test' },
  Service: { Auth: 'auth' },
  observeProblem: jest.fn(),
}));
jest.mock('../lib/bus/EventBus', () => ({
  useEventBus: () => ({ dispatch: jest.fn(), effect: () => () => undefined }),
}));
jest.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: jest.fn() }) }));

const renderModal = () => render(<LoginModal open onClose={() => undefined}/>);

test('shows an error instead of crashing when login providers cannot be loaded', () => {
  mockUseApiList.mockReturnValue({
    data: undefined,
    loading: false,
    error: new TypeError('Failed to fetch'),
    refetch: jest.fn(),
  });

  renderModal();

  expect(screen.getByRole('alert')).toHaveTextContent('The request could not be completed');
});

test('lists the configured login providers', () => {
  mockUseApiList.mockReturnValue({
    data: {
      content: [ { id: '1', name: 'Example Provider', slug: 'example', provider: 'Google', loginUrl: 'https://accounts.example.test/authorize?' } ],
      total: 1,
      totalPages: 1,
    },
    loading: false,
    error: undefined,
    refetch: jest.fn(),
  });

  renderModal();

  expect(screen.getByRole('button', { name: 'Example Provider' })).toBeInTheDocument();
});
