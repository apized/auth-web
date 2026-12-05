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
jest.mock('../components/ApiKeyManager', () => () => <div>API key manager</div>);
jest.mock('../components/PasskeyManager', () => () => null);
jest.mock('../components/UserForm', () => () => null);
jest.mock('../components/audit/ApizedAudit', () => () => null);

test('does not show the current administrator’s API keys on another user’s page', () => {
  mockViewedUserId = 'other-user';
  mockCurrentUserId = 'admin';
  render(<UserPage/>);
  expect(screen.queryByText('API key manager')).toBeNull();
});

test('shows the API key manager on the current user’s page', () => {
  mockViewedUserId = 'admin';
  mockCurrentUserId = 'admin';
  render(<UserPage/>);
  expect(screen.getByText('API key manager')).toBeTruthy();
});
