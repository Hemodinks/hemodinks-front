import { Users } from 'lucide-react';
import type { AuthSession } from '../../types';
import { AlertMessage, ToastMessage } from '../../shared/components/ui';
import { ClinicTeamCard } from './ClinicTeamCard';
import { useClinicTeams } from './useClinicTeams';

// embedded: dentro da seção "Equipes" do formulário da clínica, sem título próprio (antes eram duas áreas de equipe).
type ClinicTeamsPanelProps = { session: AuthSession; clinicId: number; clinicName: string; embedded?: boolean };

export function ClinicTeamsPanel({ session, clinicId, clinicName, embedded = false }: ClinicTeamsPanelProps) {
  const state = useClinicTeams({ session, clinicId });
  return (
    <section className={embedded ? 'clinic-teams-panel is-embedded' : 'clinic-teams-panel'} aria-label={embedded ? `Equipes de ${clinicName}` : undefined}>
      {!embedded && <div className="settings-section-heading">
        <span className="settings-section-icon"><Users size={19} /></span>
        <div><span className="eyebrow">Acesso coletivo</span><h3>Equipes de {clinicName}</h3></div>
      </div>}
      {state.error && <AlertMessage type="error">{state.error}</AlertMessage>}
      {state.message && <ToastMessage type="success">{state.message}</ToastMessage>}
      <div className="team-list">
        {!state.loading && state.teams.length === 0 && <p className="file-hint">Nenhuma equipe cadastrada. Use “Adicionar equipe” abaixo e salve a clínica.</p>}
        {state.teams.map((team) => <ClinicTeamCard key={team.id} team={team} state={state} />)}
      </div>
    </section>
  );
}
