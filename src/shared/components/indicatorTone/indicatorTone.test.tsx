import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { toneForDays, toneForGlosa, toneForTerm } from './indicatorTone';
import { ToneBadge, ToneDot } from './ToneBadge';

describe('tons dos indicadores', () => {
  it('dias médios: até 30 ótimo, até 60 na média, acima crítico', () => {
    expect([null, 0, 30, 30.1, 60, 60.1, 200].map(toneForDays)).toEqual(['neutral', 'good', 'good', 'average', 'average', 'bad', 'bad']);
  });

  it('taxa de glosa: até 3% ótimo, até 7% na média, acima crítico', () => {
    expect([null, 0, 0.03, 0.031, 0.07, 0.0701].map(toneForGlosa)).toEqual(['neutral', 'good', 'good', 'average', 'average', 'bad']);
  });

  it('prazo: 30, 60 e 90 dias; acima de 90 é crítico', () => {
    expect([undefined, 30, 31, 60, 61, 90, 91].map(toneForTerm)).toEqual(['neutral', 'good', 'average', 'average', 'warning', 'warning', 'bad']);
  });

  it('o tom sempre tem texto; neutro não desenha nada', () => {
    const { container, rerender } = render(<><ToneBadge tone="bad" /><ToneDot tone="warning" /></>);
    expect(screen.getByText('Crítico')).toBeInTheDocument();
    expect(screen.getByText('Atenção')).toHaveClass('sr-only');
    rerender(<><ToneBadge tone="neutral" /><ToneDot tone="neutral" /></>);
    expect(container).toBeEmptyDOMElement();
  });
});
