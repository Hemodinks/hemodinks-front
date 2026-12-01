import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Pencil, X } from 'lucide-react';
import type { AuthSession } from '../../types';
import { getPlatformClinic } from '../../services';
import { Button } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { ADMIN_PROFILE_ID, SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatters';
import { decodeJwtPayload } from '../../shared/utils/jwt';
import './clinicCnpjWarning.css';

type Props = {
  session: AuthSession;
  onUpdateClinic: () => void;
};

const DISMISS_KEY = 'hemodinks.clinicCnpjWarningDismissed';

function canViewClinicCnpjWarning(profileId: number) {
  return profileId === ADMIN_PROFILE_ID || profileId === SUPER_ADMIN_PROFILE_ID;
}

// Dispensa vale para esta sessão de login e esta clínica: guarda só o id da sessão (sid, não é credencial) e a clínica,
// então o aviso volta no próximo login ou ao trocar de clínica enquanto o CNPJ continuar faltando.
function dismissMarker(session: AuthSession) {
  const claims = decodeJwtPayload(session.token);
  return JSON.stringify([claims?.sid ?? claims?.auth_time ?? session.user.id, session.user.clinicaId ?? 0]);
}
function readDismissed(marker: string) {
  try { return sessionStorage.getItem(DISMISS_KEY) === marker; } catch { return false; }
}

export function ClinicCnpjWarning({ session, onUpdateClinic }: Props) {
  const clinicId = session.user.clinicaId ?? 0;
  const canView = canViewClinicCnpjWarning(session.user.perfilId);
  const marker = dismissMarker(session);
  const [dismissedMarker, setDismissedMarker] = useState(() => (readDismissed(marker) ? marker : ''));
  const clinicQuery = useQuery({
    queryKey: queryKeys.currentClinic(session.token, clinicId),
    queryFn: () => getPlatformClinic(clinicId, session.token),
    enabled: canView && clinicId > 0,
    staleTime: 30_000,
  });

  if (!canView || !clinicQuery.data || clinicQuery.data.cnpj?.trim() || dismissedMarker === marker || readDismissed(marker)) return null;

  const dismiss = () => {
    try { sessionStorage.setItem(DISMISS_KEY, marker); } catch { /* Sem storage: some só até recarregar. */ }
    setDismissedMarker(marker);
  };

  // Linha fina (antes uma faixa alta com ícone grande): texto, "Atualizar clínica" e dispensar.
  return (
    <div className="clinic-cnpj-warning" role="status" aria-live="polite">
      <AlertTriangle className="clinic-cnpj-warning-icon" size={16} aria-hidden="true" />
      <div className="clinic-cnpj-warning-copy">
        <strong>Cadastro da clínica incompleto</strong>
        <span>Informe um CNPJ válido para manter os dados cadastrais atualizados.</span>
      </div>
      <Button variant="primary" onClick={onUpdateClinic}><Pencil size={14} />Atualizar clínica</Button>
      <button type="button" className="clinic-cnpj-warning-dismiss" aria-label="Dispensar aviso do cadastro da clínica"
        title="Dispensar até o próximo login" onClick={dismiss}><X size={16} aria-hidden="true" /></button>
    </div>
  );
}
