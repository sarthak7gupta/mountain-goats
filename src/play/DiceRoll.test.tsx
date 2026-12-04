import { fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import DiceRoll from './DiceRoll';

afterEach(() => vi.unstubAllGlobals());
const cubes = () => document.querySelectorAll('.cube');

it('throws dice only for a new roll, then clears them away', () => {
  const { rerender } = render(<DiceRoll values={[3, 5]} rollKey="1-0" />);
  expect(cubes()).toHaveLength(0); // the roll already on screen at page load
  rerender(<DiceRoll values={[6, 1, 2]} rollKey="1-1" />);
  expect(cubes()).toHaveLength(3);
  // Each die lands showing its value: the face's rotation is undone by the cube's.
  expect((document.querySelector('.thrown') as HTMLElement).style.getPropertyValue('--ry')).toBe(
    '180deg'
  );
  fireEvent.animationEnd(document.querySelector('.dice-roll') as HTMLElement);
  expect(cubes()).toHaveLength(0);
});

it('stays still for people who prefer reduced motion', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const { rerender } = render(<DiceRoll values={[3]} rollKey="1-0" />);
  rerender(<DiceRoll values={[4]} rollKey="1-1" />);
  expect(cubes()).toHaveLength(0);
});
