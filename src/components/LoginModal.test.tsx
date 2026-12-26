import React from 'react';
import { render, screen } from '@testing-library/react';
import LoginModal from './LoginModal';

const mockUseApiList = vi.fn();
vi.mock('../api/ApiHooks', () => ({ useApiList: (...args: unknown[]) => mockUseApiList(...args) }));
vi.mock('../api/Api', () => ({
  __esModule: true,
  default: () => ({ create: vi.fn().mockResolvedValue({}) }),
  serviceRegistry: { auth: 'https://auth.example.test' },
  Service: { Auth: 'auth' },
  observeProblem: vi.fn(),
}));
vi.mock('../lib/bus/EventBus', () => ({
  useEventBus: () => ({ dispatch: vi.fn(), effect: () => () => undefined }),
}));
vi.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: vi.fn() }) }));

const renderModal = () => render(<LoginModal open onClose={() => undefined}/>);

test('shows an error instead of crashing when login providers cannot be loaded', () => {
  mockUseApiList.mockReturnValue({
    data: undefined,
    loading: false,
    error: new TypeError('Failed to fetch'),
    refetch: vi.fn(),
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
    refetch: vi.fn(),
  });

  renderModal();

  expect(screen.getByRole('button', { name: 'Example Provider' })).toBeInTheDocument();
});
