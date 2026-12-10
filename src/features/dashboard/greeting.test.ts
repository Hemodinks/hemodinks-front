import { expect, it } from 'vitest';
import { greetingFor } from './greeting';

it.each([
  [0, 'Boa noite'], [4, 'Boa noite'], [5, 'Bom dia'], [11, 'Bom dia'],
  [12, 'Boa tarde'], [17, 'Boa tarde'], [18, 'Boa noite'], [23, 'Boa noite'],
])('às %ih cumprimenta com "%s"', (hour, expected) => {
  expect(greetingFor(new Date(2026, 11, 3, hour, 30))).toBe(expected);
});
