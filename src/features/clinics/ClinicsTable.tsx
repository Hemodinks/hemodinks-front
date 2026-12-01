import { CircleCheck, CircleX, LogIn, MoreHorizontal, Pencil, Power } from 'lucide-react';
import type { PlatformClinic } from '../../types';
import { CompanyLogo } from '../../shared/components/CompanyLogo';
import { PopoverMenu } from '../../shared/components/PopoverMenu';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { IconButton } from '../../shared/components/ui';
import { API_ASSET_BASE_URL } from '../../shared/utils/formatters';
import type { ClinicSortField } from './clinicFormModel';
import { subscriptionInfo, usersLabel } from './clinicDisplay';

type Props = {
  clinics: PlatformClinic[];
  loading: boolean;
  emptyLabel: string;
  currentClinicId?: number | null;
  canManagePlatformClinics: boolean;
  sortBy: ClinicSortField;
  sortDirection: 'asc' | 'desc';
  onSortChange: (field: ClinicSortField) => void;
  onEdit: (clinic: PlatformClinic) => void;
  onDeactivate: (clinic: PlatformClinic) => void | Promise<void>;
  onSwitch: (clinic: PlatformClinic) => void | Promise<void>;
};

// Colunas: Clínica (com "Atual"), Plano, Assinatura (status, validade e aviso de vencimento), Usuários ("2 de 100"),
// Situação e Ações. "Acessar" usa ícone de entrada (antes uma seta de voltar) e "Desativar" fica no "⋯" (antes lixeira).
export function ClinicsTable({ clinics, loading, emptyLabel, currentClinicId, canManagePlatformClinics, sortBy, sortDirection, onSortChange, onEdit, onDeactivate, onSwitch }: Props) {
  const sortHeader = (field: ClinicSortField, label: string) => <SortableTableHeader field={field} label={label}
    activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />;

  return (
    <div className="table-wrap clinics-table-wrap" data-tour="clinics-switch">
      <table className="users-table clinics-table">
        <thead><tr>{sortHeader('nome', 'Clínica')}{sortHeader('plano', 'Plano')}{sortHeader('assinatura', 'Assinatura')}{sortHeader('usuarios', 'Usuários')}{sortHeader('status', 'Situação')}<th className="clinics-actions-col">Ações</th></tr></thead>
        <tbody>
          {loading ? <tr><td colSpan={6} className="empty-row">Carregando clínicas...</td></tr> : clinics.length ? clinics.map((clinic) => {
            const current = clinic.id === currentClinicId;
            const subscription = subscriptionInfo(clinic);
            const canSwitchOrDeactivate = canManagePlatformClinics && clinic.ativa && !current;
            return (
              <tr key={clinic.id} className={current ? 'is-current' : undefined}>
                <td data-label="Clínica"><div className="clinic-name-cell">
                  <CompanyLogo companyName={clinic.nome} photo={clinic.fotoUrl ? `${API_ASSET_BASE_URL}${clinic.fotoUrl}` : null} className="clinic-list-logo" />
                  <span><strong>{clinic.nome}{current && <span className="clinic-current-tag">Atual</span>}</strong><small>{clinic.slug}</small></span>
                </div></td>
                <td data-label="Plano">{clinic.plano}</td>
                <td data-label="Assinatura"><span className="clinic-subscription">
                  <span>{subscription.status}</span>
                  <small>{subscription.detail}</small>
                  {subscription.alert && <span className={`clinic-subscription-alert is-${subscription.alert.tone}`}>{subscription.alert.label}</span>}
                </span></td>
                <td data-label="Usuários">{usersLabel(clinic)}</td>
                <td data-label="Situação"><span className={`status-pill ${clinic.ativa ? 'ok' : 'inactive-soft'}`}>
                  {clinic.ativa ? <CircleCheck size={14} /> : <CircleX size={14} />}{clinic.ativa ? 'Ativa' : 'Inativa'}
                </span></td>
                <td data-label="Ações"><div className="row-actions clinics-row-actions">
                  {canSwitchOrDeactivate && <IconButton label={`Acessar ${clinic.nome}`} title="Acessar esta clínica" onClick={() => void onSwitch(clinic)}><LogIn size={17} /></IconButton>}
                  <IconButton label={`Editar ${clinic.nome}`} title="Editar" tone="muted" onClick={() => onEdit(clinic)}><Pencil size={17} /></IconButton>
                  {canSwitchOrDeactivate && <PopoverMenu label={`Mais ações de ${clinic.nome}`} title="Mais ações" triggerClassName="icon-button muted clinics-row-menu-trigger"
                    trigger={<MoreHorizontal size={18} aria-hidden="true" />} panelLabel={`Ações de ${clinic.nome}`}>
                    <button type="button" className="popover-menu-item is-danger" aria-label={`Desativar ${clinic.nome}`} onClick={() => void onDeactivate(clinic)}>
                      <Power size={17} aria-hidden="true" />Desativar
                    </button>
                  </PopoverMenu>}
                </div></td>
              </tr>
            );
          }) : <tr><td colSpan={6} className="empty-row">{emptyLabel}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
