import { createClient } from '@apized/client';
import { apiKeyResource, oauthResource, roleResource, userResource } from './generated';

test('generated descriptors describe the auth CRUD routes used by the app', () => {
  expect([userResource.path, roleResource.path, oauthResource.path, apiKeyResource.path]).toEqual(['users', 'roles', 'oauths', 'apiKeys']);
  expect(roleResource.operations.map(operation => operation.kind)).toContain('list');
  expect(userResource.operations.map(operation => operation.kind)).not.toContain('remove');
});

// Type-only regression: the published contract does not expose a user remove operation.
const checkOperations = () => {
  const users = createClient({ baseUrl: 'https://auth.example' }).resource(userResource);
  // @ts-expect-error user removal is not declared by this contract
  users.remove('id');
};
void checkOperations;
