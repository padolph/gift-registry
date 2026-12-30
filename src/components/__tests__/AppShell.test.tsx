/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { version } from '../../../package.json';
import { AppShell } from '../AppShell';

it('shows which version is running next to the name', () => {
  render(
    <AppShell nav={[]} current="/">
      <p>Page</p>
    </AppShell>,
  );
  expect(screen.getByRole('banner')).toHaveTextContent(`Gift Registry v${version}`);
});
