// Faixas de cor dos indicadores (painel e "A receber"). O tom sempre vai junto de um rótulo em texto: a cor não
// é a única informação. As cores vêm do Visual do sistema (--teal, --amber, --blood) e somem no estilo neutro.
export type IndicatorTone = 'good' | 'average' | 'warning' | 'bad' | 'neutral';

export const TONE_LABELS: Record<Exclude<IndicatorTone, 'neutral'>, string> = {
  good: 'Ótimo', average: 'Na média', warning: 'Atenção', bad: 'Crítico',
};

/** Dias médios no painel: até 30 ótimo, 31–60 na média, acima de 60 crítico. */
export const DAYS_TONE_LIMITS = { good: 30, average: 60 } as const;
/** Taxa de glosa: até 3% ótimo, até 7% na média, acima disso crítico. */
export const GLOSA_TONE_LIMITS = { good: 0.03, average: 0.07 } as const;
/** Prazo e idade do valor a receber: 30, 60 e 90 dias; acima de 90 é crítico. */
export const TERM_TONE_LIMITS = { good: 30, average: 60, warning: 90 } as const;

export function toneForDays(value: number | null | undefined): IndicatorTone {
  if (value == null) return 'neutral';
  return value <= DAYS_TONE_LIMITS.good ? 'good' : value <= DAYS_TONE_LIMITS.average ? 'average' : 'bad';
}

export function toneForGlosa(rate: number | null | undefined): IndicatorTone {
  if (rate == null) return 'neutral';
  return rate <= GLOSA_TONE_LIMITS.good ? 'good' : rate <= GLOSA_TONE_LIMITS.average ? 'average' : 'bad';
}

export function toneForTerm(days: number | null | undefined): IndicatorTone {
  if (days == null) return 'neutral';
  if (days <= TERM_TONE_LIMITS.good) return 'good';
  if (days <= TERM_TONE_LIMITS.average) return 'average';
  return days <= TERM_TONE_LIMITS.warning ? 'warning' : 'bad';
}
