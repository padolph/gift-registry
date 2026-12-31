/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { requireViewer } from '@/lib/auth';
import { registry } from '@/lib/registry';
import EventsPage from '../page';

jest.mock('@/lib/auth', () => ({ requireViewer: jest.fn() }));
jest.mock('@/lib/registry', () => ({ registry: { listEvents: jest.fn() } }));

const listEvents = jest.mocked(registry.listEvents);
const event = { id: 'e1', date: '2027-12-25', wrap: 'pine' as const, archived: false };

beforeEach(() => {
  listEvents.mockReset();
  jest.mocked(requireViewer).mockResolvedValue({
    id: 'user-nora',
    name: 'Nora',
    isAdmin: false,
    sessionId: 's',
    signedInRecently: true,
  });
});

describe('EventsPage', () => {
  it('shows the viewer’s upcoming events and who has a list', async () => {
    listEvents.mockResolvedValue([
      { ...event, name: 'Winter holiday', listOwners: 'everyone' },
      { ...event, id: 'e2', name: 'Birthday', listOwners: ['Nora', 'Theo'] },
      { ...event, id: 'e3', name: 'Long ago', listOwners: 'everyone', archived: true },
    ]);
    render(await EventsPage());
    expect(listEvents).toHaveBeenCalledWith('user-nora');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Winter holiday',
      'Birthday',
      'Archived',
    ]);
    expect(screen.getByRole('link', { name: /Winter holiday/ })).toHaveAttribute('href', '/events/e1');
    expect(screen.getByRole('link', { name: /Long ago/ })).toHaveAttribute('href', '/events/e3');
    expect(screen.getByText('Everyone has a list')).toBeInTheDocument();
    expect(screen.getByText('Lists for Nora and Theo')).toBeInTheDocument();
  });

  it('says “List” when only one person has one', async () => {
    listEvents.mockResolvedValue([{ ...event, name: 'Birthday', listOwners: ['Nora'] }]);
    render(await EventsPage());
    expect(screen.getByText('List for Nora')).toBeInTheDocument();
  });

  it('explains an empty page', async () => {
    listEvents.mockResolvedValue([]);
    render(await EventsPage());
    expect(screen.getByText(/No events yet/)).toBeInTheDocument();
  });

  it('loads nothing for someone who is not signed in', async () => {
    jest.mocked(requireViewer).mockRejectedValue(new Error('NEXT_REDIRECT'));
    await expect(EventsPage()).rejects.toThrow('NEXT_REDIRECT');
    expect(listEvents).not.toHaveBeenCalled();
  });
});
