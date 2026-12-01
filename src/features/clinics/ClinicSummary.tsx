import { Pencil } from 'lucide-react';
import type { PlatformClinic } from '../../types';
import { CompanyLogo } from '../../shared/components/CompanyLogo';
import { Button } from '../../shared/components/ui';
import { API_ASSET_BASE_URL } from '../../shared/utils/formatters';
import { formatCnpjInput } from '../../shared/utils/cnpj';
import { subscriptionInfo, usersLabel } from './clinicDisplay';

type Props = { clinic: PlatformClinic; onEdit: (clinic: PlatformClinic) => void };

// Para o Administrador (que só vê a própria clínica): resumo dos dados e do plano, em vez de uma tabela de uma linha.
// Plano e assinatura são só leitura: quem altera é o SuperAdministrador (a API recusa a mudança, #444).
export function ClinicSummary({ clinic, onEdit }: Props) {
  const subscription = subscriptionInfo(clinic);
  return (
    <section className="clinic-summary" aria-labelledby="clinic-summary-title">
      <div className="clinic-summary-head">
        <CompanyLogo companyName={clinic.nome} photo={clinic.fotoUrl ? `${API_ASSET_BASE_URL}${clinic.fotoUrl}` : null} className="clinic-summary-logo" />
        <div className="clinic-summary-name">
          <h3 id="clinic-summary-title">{clinic.nome}</h3>
          <small>{clinic.slug}{clinic.cnpj ? ` · CNPJ ${formatCnpjInput(clinic.cnpj)}` : ''}</small>
        </div>
        <Button variant="primary" className="clinic-summary-edit" onClick={() => onEdit(clinic)}><Pencil size={16} />Editar dados da clínica</Button>
      </div>
      <dl className="clinic-summary-grid">
        <div><dt>Plano</dt><dd>{clinic.plano}</dd></div>
        <div><dt>Assinatura</dt><dd>{subscription.status}<small>{subscription.detail}</small>
          {subscription.alert && <span className={`clinic-subscription-alert is-${subscription.alert.tone}`}>{subscription.alert.label}</span>}</dd></div>
        <div><dt>Usuários</dt><dd>{usersLabel(clinic)}</dd></div>
        <div><dt>Situação</dt><dd>{clinic.ativa ? 'Ativa' : 'Inativa'}</dd></div>
      </dl>
      <p className="clinic-summary-hint">Plano, assinatura e limite de usuários são definidos pela administração da plataforma.</p>
    </section>
  );
}
