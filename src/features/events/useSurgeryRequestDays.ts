import { useCallback, useEffect, useState } from 'react';
import { getSolicitacoesCirurgiaCalendario } from '../../services';
import type { AuthSession } from '../../types';

type State = { key: string; counts: Map<string, number> };
const empty = new Map<string, number>();

// Quantas cirurgias foram solicitadas em cada dia da grade visível. Falha aqui não atrapalha a agenda:
// o calendário continua com os eventos e só deixa de marcar as solicitações.
export function useSurgeryRequestDays(session: AuthSession, enabled: boolean, from: string, to: string) {
  const key = enabled && from && to ? `${from}|${to}` : '';
  const [state, setState] = useState<State>({ key: '', counts: empty });
  const [reloadToken, setReloadToken] = useState(0);
  const token = session.token;

  useEffect(() => {
    if (!key) return;
    let active = true;
    Promise.resolve().then(() => getSolicitacoesCirurgiaCalendario(token, from, to))
      .then(days => { if (active) setState({ key, counts: new Map(days.map(day => [day.data, day.total])) }); })
      .catch(() => { if (active) setState({ key, counts: empty }); });
    return () => { active = false; };
  }, [key, from, to, token, reloadToken]);

  const reload = useCallback(() => setReloadToken(value => value + 1), []);
  return { counts: key && state.key === key ? state.counts : empty, reload };
}
