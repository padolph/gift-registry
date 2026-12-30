/** @jest-environment jsdom */
import { render } from '@testing-library/react';
import { RefreshOnReturn } from '../RefreshOnReturn';

const mockRefresh = jest.fn();
const mockRouter = { refresh: mockRefresh };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));

it('refreshes when the page is shown again, but not when it is hidden or gone', () => {
  const visibility = jest.spyOn(document, 'visibilityState', 'get');
  const { unmount } = render(<RefreshOnReturn />);
  visibility.mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  expect(mockRefresh).not.toHaveBeenCalled();
  visibility.mockReturnValue('visible');
  document.dispatchEvent(new Event('visibilitychange'));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
  unmount();
  document.dispatchEvent(new Event('visibilitychange'));
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});
