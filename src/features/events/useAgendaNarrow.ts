import { useSyncExternalStore } from 'react';

// Celular/tablet estreito (mesmo corte do CSS da agenda): usado para recolher seções que no desktop ficam abertas.
const NARROW_QUERY = '(max-width: 760px)';
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia?.(NARROW_QUERY);
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
};
const isNarrow = () => window.matchMedia?.(NARROW_QUERY).matches ?? false;
export const useAgendaNarrow = () => useSyncExternalStore(subscribe, isNarrow, () => false);
