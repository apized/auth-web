import React from 'react';
import { render, screen } from '@testing-library/react';
import UserPage from './UserPage';

let mockViewedUserId = 'other-user';
let mockCurrentUserId = 'admin';

jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useParams: () => ({ id: mockViewedUserId }) }));
jest.mock('../api/ApiHooks', () => ({
  useApiGet: () => ({ data: { id: mockViewedUserId, username: mockViewedUserId }, loading: false }),
  useApiList: () => ({ data: { content: [] }, loading: false }),
}));
jest.mock('../api/Api', () => ({ __esModule: true, default: () => ({}), Service: { Auth: 'auth' }, serviceRegistry: {} }));
jest.mock('../context/UserContext', () => ({ useAuthContext: () => ({ id: mockCurrentUserId, isAllowed: () => true }) }));
jest.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: jest.fn() }) }));
jest.mock('../components/ApiKeyManager', () => ({ userId, canCreate }: { userId: string; canCreate: boolean }) => <div>API key manager for {userId}, create: {String(canCreate)}</div>);
jest.mock('../components/PasskeyManager', () => () => null);
jest.mock('../components/UserForm', () => () => null);
jest.mock('../components/audit/ApizedAudit', () => () => null);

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
