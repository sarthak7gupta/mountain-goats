import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import LocalGame from './LocalGame';

afterEach(() => localStorage.clear());

it('sets up a pass-and-play game, passes the turn and resumes after a reload', () => {
  const { unmount } = render(<LocalGame onExit={vi.fn()} />);
  const start = screen.getByRole('button', { name: 'Start with 2 players' });
  // Seats start as "Player 1", "Player 2"; a blank name blocks the start.
  expect(screen.getByLabelText('Player 1')).toHaveValue('Player 1');
  fireEvent.change(screen.getByLabelText('Player 1'), { target: { value: ' ' } });
  expect(start).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Player 1'), { target: { value: 'Ann' } });
  fireEvent.change(screen.getByLabelText('Player 2'), { target: { value: 'Bo' } });
  fireEvent.click(start);

  expect(screen.getByRole('heading', { name: 'Ann, your move.' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Die 1:/ }));
  expect(screen.getByRole('button', { name: /^Die 1:/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: /^End turn/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Pass turn' }));
  expect(screen.getByRole('heading', { name: 'Bo, your move.' })).toBeInTheDocument();

  unmount();
  render(<LocalGame onExit={vi.fn()} />);
  expect(screen.getByRole('heading', { name: 'Bo, your move.' })).toBeInTheDocument();
});

it('plays with the keyboard: a number picks a die, C clears, E asks before ending', () => {
  render(<LocalGame onExit={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Player 1'), { target: { value: 'Ann' } });
  fireEvent.change(screen.getByLabelText('Player 2'), { target: { value: 'Bo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Start with 2 players' }));
  fireEvent.keyDown(window, { key: '2' });
  expect(screen.getByRole('button', { name: /^Die 2:/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.keyDown(window, { key: 'c' });
  expect(screen.getByRole('button', { name: /^Die 2:/ })).toHaveAttribute('aria-pressed', 'false');
  fireEvent.keyDown(window, { key: 'e' });
  expect(screen.getByRole('alertdialog', { name: 'Pass with unused dice?' })).toBeInTheDocument();
});

it('switches the board between 3D and 2D and remembers the choice', () => {
  const { unmount, container } = render(<LocalGame onExit={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Player 1'), { target: { value: 'Ann' } });
  fireEvent.change(screen.getByLabelText('Player 2'), { target: { value: 'Bo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Start with 2 players' }));
  // jsdom has no portrait phone, so the 3D table is the default.
  expect(screen.getByRole('button', { name: '3D' })).toHaveAttribute('aria-pressed', 'true');
  expect(container.querySelector('.play-board')).toHaveClass('board-iso');
  fireEvent.click(screen.getByRole('button', { name: '2D' }));
  expect(container.querySelector('.play-board')).toHaveClass('board-flat');

  unmount();
  render(<LocalGame onExit={vi.fn()} />);
  expect(screen.getByRole('button', { name: '2D' })).toHaveAttribute('aria-pressed', 'true');
});
