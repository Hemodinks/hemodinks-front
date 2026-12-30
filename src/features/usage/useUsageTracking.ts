import { useEffect, useRef } from 'react';
import type { AppView, ModuleMode } from '../../appTypes';
import type { AuthSession } from '../../types/auth';
import { isAnonymousTeamSession } from '../auth/teamSession';
import { PATIENT_PROFILE_ID } from '../../shared/utils/formatterConstants';
import { configureUsageTracking, screenUsageKey, stopUsageTracking, trackScreen } from './usageTracker';

// Liga a contagem de uso enquanto houver sessão que a API aceita (não Paciente, não equipe sem operador)
// e conta cada troca de tela.
export function useUsageTracking(session: AuthSession, activeView: AppView, moduleMode: ModuleMode) {
  const tokenRef = useRef(session.token);
  useEffect(() => { tokenRef.current = session.token; }, [session.token]);
  const enabled = session.user.perfilId !== PATIENT_PROFILE_ID && !isAnonymousTeamSession(session);
  const identity = `${session.user.id}:${session.user.clinicaSlug ?? ''}`;

  useEffect(() => {
    if (!enabled) return undefined;
    configureUsageTracking(() => tokenRef.current);
    return stopUsageTracking;
  }, [enabled, identity]);

  useEffect(() => {
    if (enabled) trackScreen(screenUsageKey(activeView, moduleMode));
  }, [enabled, identity, activeView, moduleMode]);
}
