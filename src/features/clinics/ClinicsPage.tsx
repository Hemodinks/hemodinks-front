import { useEffect, useEffectEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import type { AuthSession, SelectClinicResponse } from '../../types';
import { AlertMessage, Button, DataPanel, IconButton, SearchField, ToastMessage } from '../../shared/components/ui';
import { pluralize } from '../../shared/utils/pluralize';
import { ClinicForm } from './ClinicForm';
import { ClinicsTable } from './ClinicsTable';
import { ClinicSummary } from './ClinicSummary';
import { matchesClinicSearch } from './clinicDisplay';
import { useClinicsPage } from './useClinicsPage';
import type { ClinicSortField } from './clinicFormModel';
import { MobileSort } from '../../shared/components/MobileSort';
import { SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatters';
import './clinics.css';
import './clinics-mobile.css';

const SORT_OPTIONS: [ClinicSortField, string][] = [['nome', 'Clínica'], ['plano', 'Plano'], ['assinatura', 'Assinatura'], ['usuarios', 'Usuários'], ['status', 'Situação']];

type ClinicsPageProps = {
  session: AuthSession;
  onClinicSelected: (result: SelectClinicResponse) => void;
};

// SuperAdministrador: lista de clínicas com busca. Administrador: resumo da própria clínica. O formulário abre no
// lugar da lista (antes abria embaixo dela, exigindo rolar a página).
export function ClinicsPage({ session, onClinicSelected }: ClinicsPageProps) {
  const page = useClinicsPage({ session, onClinicSelected });
  const isSuperAdmin = session.user.perfilId === SUPER_ADMIN_PROFILE_ID;
  const [search, setSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedClinicId = Number(searchParams.get('editar'));

  // #292: openEdit muda a cada renderização; como Effect Event não reexecuta o efeito.
  const openRequestedClinic = useEffectEvent((clinic: (typeof page.clinics)[number]) => page.openEdit(clinic));
  useEffect(() => {
    if (page.loading || page.formOpen || !requestedClinicId) return;
    const requestedClinic = page.clinics.find((clinic) => clinic.id === requestedClinicId);
    if (!requestedClinic) return;
    openRequestedClinic(requestedClinic);
    setSearchParams({}, { replace: true });
  }, [page.loading, page.formOpen, page.clinics, requestedClinicId, setSearchParams]);

  const messages = <>
    {page.success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{page.success}</ToastMessage>}
    {page.error && <div id="clinic-password-api-error"><AlertMessage type="error">{page.error}</AlertMessage></div>}
  </>;

  if (page.formOpen) {
    return (
      <section className="workspace clinics-workspace" data-tour="clinics-overview">
        {page.error && <div id="clinic-password-api-error"><AlertMessage type="error">{page.error}</AlertMessage></div>}
        <ClinicForm
          session={session}
          isSuperAdmin={isSuperAdmin}
          editing={page.editing}
          form={page.form}
          setForm={page.setForm}
          photoPreview={page.photoPreview}
          setPhotoPreview={page.setPhotoPreview}
          saving={page.saving}
          passwordError={page.passwordError}
          onPhotoChange={page.handlePhotoChange}
          onSubmit={page.submit}
          onClose={page.closeForm}
        />
        {page.confirmationDialog}
      </section>
    );
  }

  const visibleClinics = page.sortedClinics.filter((clinic) => matchesClinicSearch(clinic, search));
  const ownClinic = !isSuperAdmin && page.clinics.length === 1 ? page.clinics[0] : null;
  const title = ownClinic ? 'Dados da clínica'
    : page.clinics.length ? pluralize(page.clinics.length, 'clínica cadastrada', 'clínicas cadastradas') : 'Nenhuma clínica cadastrada';

  return (
    <section className="workspace clinics-workspace" data-tour="clinics-overview">
      <DataPanel className="clinics-panel">
        <div className="data-header">
          <div><span className="eyebrow">{isSuperAdmin ? 'Plataforma multiclínica' : 'Clínica'}</span><h2>{title}</h2></div>
          <div className="table-tools">
            {isSuperAdmin && <Button variant="primary" className="clinics-new" aria-label="Nova clínica" onClick={page.openNew} data-tour="clinics-new"><Plus size={17} aria-hidden="true" />Nova<span className="clinics-new-suffix"> clínica</span></Button>}
            <IconButton label="Atualizar clínicas" onClick={() => void page.loadClinics()}><RefreshCw size={18} /></IconButton>
          </div>
        </div>
        {messages}
        {ownClinic ? <ClinicSummary clinic={ownClinic} onEdit={page.openEdit} /> : <>
          {isSuperAdmin && page.clinics.length > 1 && <div className="clinics-filters">
            <SearchField label="Buscar clínicas" value={search} onValueChange={setSearch} />
          </div>}
          {isSuperAdmin && page.clinics.length > 1 && <MobileSort sortBy={page.sortBy} sortDirection={page.sortDirection}
            onSortChange={(field) => page.changeSort(field as ClinicSortField)} options={SORT_OPTIONS} className="clinics-mobile-sort" />}
          <ClinicsTable
            clinics={visibleClinics}
            loading={page.loading}
            emptyLabel={search.trim() ? 'Nenhuma clínica encontrada para a busca.' : 'Nenhuma clínica cadastrada.'}
            currentClinicId={session.user.clinicaId}
            canManagePlatformClinics={isSuperAdmin}
            sortBy={page.sortBy}
            sortDirection={page.sortDirection}
            onSortChange={page.changeSort}
            onEdit={page.openEdit}
            onDeactivate={page.deactivate}
            onSwitch={page.switchClinic}
          />
        </>}
      </DataPanel>
      {page.confirmationDialog}
    </section>
  );
}
