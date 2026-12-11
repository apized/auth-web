import { createClient } from '@apized/client';
import { authApiKeyResource, authOauthResource, authRoleResource, authUserResource } from './generated';

test('generated descriptors describe the auth CRUD routes used by the app', () => {
  expect([authUserResource.path, authRoleResource.path, authOauthResource.path, authApiKeyResource.path]).toEqual(['users', 'roles', 'oauths', 'apiKeys']);
  expect(authRoleResource.operations.map(operation => operation.kind)).toContain('list');
  expect(authUserResource.operations.map(operation => operation.kind)).not.toContain('remove');
});

// Type-only regression: the published contract does not expose a user remove operation.
const checkOperations = () => {
  const users = createClient({ baseUrl: 'https://auth.example' }).resource(authUserResource);
  // @ts-expect-error user removal is not declared by this contract
  users.remove('id');
};
void checkOperations;
