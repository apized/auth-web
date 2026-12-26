import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ApizedListPage from './ApizedListPage';
import { Service } from '../api/Api';
import { RoleSearchValueError } from '../api/RoleList';
vi.mock('@apized/client', () => ({}));

let mockLogin: () => void;
const mockEffect = vi.fn();
vi.mock('../api/Api', () => ({ __esModule: true, default: vi.fn(), Service: { Auth: 'auth' } }));
vi.mock('../lib/bus/EventBus', () => ({ EventBus: vi.fn(), useEventBus: () => ({ effect: mockEffect, dispatch: vi.fn() }) }));
vi.mock('./search/SearchBar', () => ({ default: (props: any) => <button onClick={() => props.setSearch([{ id: 'name', field: 'name', op: '~=', value: 'New' }])}>Search</button> }));
vi.mock('./ModelTable', () => ({ default: (props: any) => <div>{props.entries.map((entry: any) => <div key={entry.id}>{entry.name}</div>)}</div> }));
const query = { service: Service.Auth, path: '/roles' };

test('login refetches role results and errors are visible', async () => {
  mockEffect.mockImplementation((_event: string, callback: () => void) => { mockLogin = callback; return () => {}; });
  const list = vi.fn().mockResolvedValueOnce({ content: [{ id: '1', name: 'First role' }], total: 1, totalPages: 1 }).mockRejectedValueOnce(new RoleSearchValueError());
  render(<MemoryRouter><ApizedListPage query={query} context={{}} columns={[]} searchConfig={[]} listOverride={list} formatListError={(error) => error instanceof RoleSearchValueError ? error.message : 'Unable to load results'}/></MemoryRouter>);
  expect(await screen.findByText('First role')).toBeInTheDocument();
  act(() => mockLogin());
  expect(await screen.findByRole('alert')).toHaveTextContent('This search client does not accept');
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
});

test('failed search clears previous results', async () => {
  const list = vi.fn().mockResolvedValueOnce({ content: [{ id: '1', name: 'Previous role' }], total: 1, totalPages: 1 }).mockRejectedValueOnce(new Error('offline'));
  render(<MemoryRouter><ApizedListPage query={query} context={{}} columns={[]} searchConfig={[]} listOverride={list}/></MemoryRouter>);
  expect(await screen.findByText('Previous role')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load results');
  expect(screen.queryByText('Previous role')).not.toBeInTheDocument();
});

test('older response cannot replace newer search results', async () => {
  let resolveFirst!: (page: any) => void;
  const list = vi.fn().mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve; })).mockResolvedValueOnce({ content: [{ id: '2', name: 'New role' }], total: 1, totalPages: 1 });
  render(<MemoryRouter><ApizedListPage query={query} context={{}} columns={[]} searchConfig={[]} listOverride={list}/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  expect(await screen.findByText('New role')).toBeInTheDocument();
  await act(async () => resolveFirst({ content: [{ id: '1', name: 'Old role' }], total: 1, totalPages: 1 }));
  expect(screen.queryByText('Old role')).not.toBeInTheDocument();
  expect(screen.getByText('New role')).toBeInTheDocument();
});
