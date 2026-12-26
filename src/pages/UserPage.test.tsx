import React from 'react';
import { render, screen } from '@testing-library/react';
import UserPage from './UserPage';

let mockViewedUserId = 'other-user';
let mockCurrentUserId = 'admin';

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn(), useParams: () => ({ id: mockViewedUserId }) }));
vi.mock('../api/ApiHooks', () => ({
  useApiGet: () => ({ data: { id: mockViewedUserId, username: mockViewedUserId }, loading: false }),
  useApiList: () => ({ data: { content: [] }, loading: false }),
}));
vi.mock('../api/Api', () => ({ __esModule: true, default: () => ({}), Service: { Auth: 'auth' }, serviceRegistry: {} }));
vi.mock('../context/UserContext', () => ({ useAuthContext: () => ({ id: mockCurrentUserId, isAllowed: () => true }) }));
vi.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: vi.fn() }) }));
vi.mock('../components/ApiKeyManager', () => ({ default: ({ userId, canCreate }: { userId: string; canCreate: boolean }) => <div>API key manager for {userId}, create: {String(canCreate)}</div> }));
vi.mock('../components/PasskeyManager', () => ({ default: () => null }));
vi.mock('../components/UserForm', () => ({ default: () => null }));
vi.mock('../components/audit/ApizedAudit', () => ({ default: () => null }));

test('shows an administrator the selected user’s API key manager with create access', () => {
  mockViewedUserId = 'other-user';
  mockCurrentUserId = 'admin';
  render(<UserPage/>);
  expect(screen.getByText('API key manager for other-user, create: true')).toBeTruthy();
});

test('shows the API key manager with create access on the current user’s page', () => {
  mockViewedUserId = 'admin';
  mockCurrentUserId = 'admin';
  render(<UserPage/>);
  expect(screen.getByText('API key manager for admin, create: true')).toBeTruthy();
});
