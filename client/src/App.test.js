import { render, screen } from '@testing-library/react';
import App from './App';

test('landing page links to sign up and log in', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register');
  expect(screen.getAllByRole('link', { name: 'Log in' })[0]).toHaveAttribute('href', '/login');
});
