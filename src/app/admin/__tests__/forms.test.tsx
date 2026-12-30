/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { signInWithPasskey } from '@/lib/passkeyClient';
import { addPersonAction, createLinkAction, deleteEventAction, saveEventAction, setActiveAction, setPartnerAction } from '../actions';
import { DeleteEvent } from '../events/DeleteEvent';
import { EventForm } from '../events/EventForm';
import { PersonSettings } from '../people/[id]/PersonSettings';
import { AddPersonForm } from '../people/new/AddPersonForm';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh: jest.fn() }) }));
jest.mock('@/lib/passkeyClient', () => ({ signInWithPasskey: jest.fn() }));
jest.mock('../actions', () => ({
  addPersonAction: jest.fn(),
  createLinkAction: jest.fn(),
  deleteEventAction: jest.fn(),
  renamePersonAction: jest.fn(),
  saveEventAction: jest.fn(),
  setActiveAction: jest.fn(),
  setAdminAction: jest.fn(),
  setArchivedAction: jest.fn(),
  setPartnerAction: jest.fn(),
}));

const link = 'https://gifts.example.com/invite#abc';
const nora = { id: 'user-nora', name: 'Nora', isAdmin: false, status: 'joined' as const, partner: null };
const theo = { id: 'user-theo', name: 'Theo' };

beforeEach(() => jest.clearAllMocks());

describe('AddPersonForm', () => {
  it('asks who it is when needed, then adds the person without starting over', async () => {
    jest
      .mocked(addPersonAction)
      .mockResolvedValueOnce({ success: false, code: 'SIGN_IN_AGAIN', error: 'Confirm it’s you to continue.' })
      .mockResolvedValueOnce({ success: true, link });
    jest.mocked(signInWithPasskey).mockResolvedValue({ success: true });
    render(<AddPersonForm partners={[]} />);
    await userEvent.type(screen.getByLabelText('Name'), 'Zoe');
    await userEvent.click(screen.getByRole('button', { name: 'Add and create a link' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm it’s you' }));
    expect(addPersonAction).toHaveBeenCalledTimes(2);
    expect(addPersonAction).toHaveBeenLastCalledWith({ name: 'Zoe', isAdmin: false, partnerId: null });
    expect(screen.getByRole('heading', { name: 'Send this link to Zoe' })).toHaveFocus();
    expect(screen.getByLabelText('Link for Zoe')).toHaveValue(link);
  });

  it('shows a taken name next to the field', async () => {
    jest.mocked(addPersonAction).mockResolvedValue({ success: false, field: 'name', error: 'That name is taken.' });
    render(<AddPersonForm partners={[]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add and create a link' }));
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('That name is taken.');
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('can pair the new person with someone', async () => {
    jest.mocked(addPersonAction).mockResolvedValue({ success: true, link });
    render(<AddPersonForm partners={[theo]} />);
    await userEvent.type(screen.getByLabelText('Name'), 'Zoe');
    await userEvent.selectOptions(screen.getByLabelText('Shares spending with'), 'Theo');
    await userEvent.click(screen.getByRole('button', { name: 'Add and create a link' }));
    expect(addPersonAction).toHaveBeenCalledWith({ name: 'Zoe', isAdmin: false, partnerId: 'user-theo' });
  });

  it('survives a lost connection', async () => {
    jest.mocked(addPersonAction).mockRejectedValue(new Error('Failed to fetch'));
    render(<AddPersonForm partners={[]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add and create a link' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Add and create a link' })).toBeEnabled();
  });
});

describe('PersonSettings', () => {
  it('warns before signing out someone who has joined', async () => {
    jest.mocked(createLinkAction).mockResolvedValue({ success: true, link });
    render(<PersonSettings person={nora} partners={[]} isViewer={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Create a new link' }));
    expect(createLinkAction).not.toHaveBeenCalled();
    expect(screen.getByText(/signed out everywhere right away/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out and create link' }));
    expect(createLinkAction).toHaveBeenCalledWith('user-nora');
    expect(screen.getByLabelText('Link for Nora')).toHaveValue(link);
  });

  it('warns before turning off an account', async () => {
    jest.mocked(setActiveAction).mockResolvedValue({ success: true });
    render(<PersonSettings person={nora} partners={[]} isViewer={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Turn account off' }));
    expect(setActiveAction).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Turn off Nora’s account' }));
    expect(setActiveAction).toHaveBeenCalledWith('user-nora', false);
  });

  it('starts and ends shared spending', async () => {
    jest.mocked(setPartnerAction).mockResolvedValue({ success: true });
    render(<PersonSettings person={{ ...nora, partner: theo }} partners={[theo]} isViewer />);
    const field = screen.getByLabelText('Shares spending with');
    expect(field).toHaveDisplayValue('Theo');
    await userEvent.selectOptions(field, 'Nobody');
    await userEvent.click(screen.getByRole('button', { name: 'Save sharing' }));
    expect(setPartnerAction).toHaveBeenLastCalledWith('user-nora', null);
    await userEvent.selectOptions(field, 'Theo');
    await userEvent.click(screen.getByRole('button', { name: 'Save sharing' }));
    expect(setPartnerAction).toHaveBeenLastCalledWith('user-nora', 'user-theo');
  });

  it('explains a partner that can’t be chosen', async () => {
    jest.mocked(setPartnerAction).mockResolvedValue({ success: false, field: 'partnerId', error: 'Theo is taken.' });
    render(<PersonSettings person={nora} partners={[theo]} isViewer={false} />);
    await userEvent.selectOptions(screen.getByLabelText('Shares spending with'), 'Theo');
    await userEvent.click(screen.getByRole('button', { name: 'Save sharing' }));
    expect(screen.getByLabelText('Shares spending with')).toHaveAccessibleDescription(/Theo is taken\./);
  });

  it('offers no way to lock yourself out', () => {
    render(<PersonSettings person={nora} partners={[theo]} isViewer />);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Save name', 'Save sharing']);
  });
});

describe('EventForm', () => {
  const people = [nora, theo];

  it('adds an event for only the people chosen', async () => {
    jest.mocked(saveEventAction).mockResolvedValue({ success: true });
    render(<EventForm people={people} />);
    await userEvent.type(screen.getByLabelText('Name'), 'Birthday');
    await userEvent.type(screen.getByLabelText('Date'), '2028-07-04');
    await userEvent.click(screen.getByRole('radio', { name: 'Stars' }));
    await userEvent.click(screen.getByRole('radio', { name: /Only certain people/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Theo' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add event' }));
    expect(saveEventAction).toHaveBeenCalledWith(null, {
      name: 'Birthday',
      date: '2028-07-04',
      wrap: 'stars',
      listOwnerIds: ['user-theo'],
    });
    expect(push).toHaveBeenCalledWith('/admin');
  });

  it('shows an archived event as read-only', () => {
    render(
      <EventForm
        people={people}
        event={{ id: 'e', name: 'Old', date: '2020-01-01', wrap: 'pine', archived: true, listOwnerIds: 'everyone' }}
      />,
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reopen event' })).toBeInTheDocument();
  });
});

describe('DeleteEvent', () => {
  it('warns first, can be cancelled, then deletes and goes back', async () => {
    jest.mocked(deleteEventAction).mockResolvedValue({ success: true });
    render(<DeleteEvent id="event-1" name="Test party" />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    expect(screen.getByText(/deleted for good/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/deleted for good/)).not.toBeInTheDocument();
    expect(deleteEventAction).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Test party' }));
    expect(deleteEventAction).toHaveBeenCalledWith('event-1');
    expect(push).toHaveBeenCalledWith('/admin');
  });

  it('asks who it is before deleting when the sign-in is old', async () => {
    jest
      .mocked(deleteEventAction)
      .mockResolvedValueOnce({ success: false, code: 'SIGN_IN_AGAIN', error: 'Confirm it’s you to continue.' })
      .mockResolvedValueOnce({ success: true });
    jest.mocked(signInWithPasskey).mockResolvedValue({ success: true });
    render(<DeleteEvent id="event-1" name="Test party" />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Test party' }));
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Confirm it’s you' }));
    expect(push).toHaveBeenCalledWith('/admin');
  });
});
