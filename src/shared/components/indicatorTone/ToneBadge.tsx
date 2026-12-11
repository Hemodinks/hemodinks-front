import { CircleAlert, CircleCheck, CircleMinus, TriangleAlert } from 'lucide-react';
import { TONE_LABELS, type IndicatorTone } from './indicatorTone';
import './indicator-tone.css';

const ICONS = { good: CircleCheck, average: CircleMinus, warning: TriangleAlert, bad: CircleAlert } as const;

/** Selo do tom com ícone e texto (a cor nunca é a única informação). */
export function ToneBadge({ tone, label }: { tone: IndicatorTone; label?: string }) {
  if (tone === 'neutral') return null;
  const Icon = ICONS[tone];
  return <span className="tone-badge" data-tone={tone}><Icon size={13} aria-hidden="true" />{label ?? TONE_LABELS[tone]}</span>;
}

/** Ponto de cor ao lado de um valor que já está escrito; o rótulo vai para leitores de tela. */
export function ToneDot({ tone }: { tone: IndicatorTone }) {
  if (tone === 'neutral') return null;
  return <span className="tone-dot" data-tone={tone}><span className="sr-only">{TONE_LABELS[tone]}</span></span>;
}
