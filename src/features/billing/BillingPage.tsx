import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AlertMessage, Button, DataPanel } from '../../shared/components/ui';
import './billing.css';
import { formatPersonName } from '../../shared/utils/formatters';
import { BillingRankingPanel, BillingSummaryModal } from './BillingPageComponents';
import { BillingDataFormatAlert, BillingKpiGrid } from './BillingSummarySection';
import { BillingDetailView } from './BillingDetailView';
import { BillingFiltersPanel } from './BillingFiltersPanel';
import { BillingResultsTable } from './BillingResultsTable';
import { getBillingActiveFilters } from './billingActiveFilters';
import {
  areBillingFiltersEqual,
  getUniqueSortedOptions,
  getBillingPage,
  loadBillingPatients,
  parseBillingDetailId,
  type BillingSortField,
} from './billingPageUtils';
import {
  buildBillingRecords,
  createEmptyBillingFilters,
  filterBillingRecords,
  groupBillingByConvenio,
  groupBillingByDoctor,
  summarizeBillingRecords,
} from './billingUtils';
import type { BillingPageProps } from './billingPageTypes';
import { BillingPendingItemsModal } from './BillingPendingItemsModal';
import { BillingReconciliationDialog } from './BillingReconciliationDialog';
import { AgreedValueStrip } from './AgreedValueParts';
import { matchesAgreedSituation } from './agreedValue';
import { useAgreedValues } from './useAgreedValues';
import { useBillingChecklistDialog } from './useBillingChecklistDialog';

const BILLING_PAGE_SIZE = 10;

export function BillingPage({
  session,
  medicalUsers,
  convenios,
  isMedical,
  canReconcile = false,
}: BillingPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultDoctorFilter = isMedical ? session.user.nome : '';
  const [filters, setFilters] = useState(() => createEmptyBillingFilters(defaultDoctorFilter));
  const [appliedFilters, setAppliedFilters] = useState(() => createEmptyBillingFilters(defaultDoctorFilter));
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState<BillingSortField>('patient');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [summaryRecordId, setSummaryRecordId] = useState<number | null>(null);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const detailRecordId = parseBillingDetailId(searchParams.get('detalhe'));

  // #292: médico vê só o próprio faturamento; o filtro é fixado na própria renderização quando o perfil/nome muda.
  const doctorScope = isMedical ? session.user.nome : null;
  const [doctorScopeFor, setDoctorScopeFor] = useState<string | null | undefined>(undefined);
  if (doctorScopeFor !== doctorScope) {
    setDoctorScopeFor(doctorScope);
    if (doctorScope !== null) {
      setFilters((current) => current.medico === doctorScope ? current : { ...current, medico: doctorScope });
      setAppliedFilters((current) => current.medico === doctorScope ? current : { ...current, medico: doctorScope });
    }
  }

  const billingQuery = useQuery({
    queryKey: [
      'billingRecords',
      session.token,
      appliedFilters.search,
      appliedFilters.medico,
      appliedFilters.convenio,
      appliedFilters.procedimento,
      appliedFilters.competenciaInicio,
      appliedFilters.competenciaFinal,
      appliedFilters.tipoCirurgia,
      appliedFilters.statusCirurgia,
      isMedical ? session.user.id : 'all',
    ],
    queryFn: () => loadBillingPatients(session.token, {
      search: appliedFilters.search.trim(),
      medico: appliedFilters.medico.trim(),
      convenio: appliedFilters.convenio.trim(),
      procedimento: appliedFilters.procedimento.trim(),
      competenciaInicio: appliedFilters.competenciaInicio,
      competenciaFinal: appliedFilters.competenciaFinal,
      tipoCirurgia: appliedFilters.tipoCirurgia,
      statusCirurgia: appliedFilters.statusCirurgia,
    }),
    staleTime: 30 * 1000,
  });

  const agreedValues = useAgreedValues(session, appliedFilters.modeloCalculo);

  const billingScopeOptions = {
    restrictToMedicalUser: isMedical,
    currentMedicalUserId: session.user.id,
    currentMedicalUserName: session.user.nome,
  };
  const allBillingRecords = buildBillingRecords(billingQuery.data ?? []);
  const billingScopeRecords = filterBillingRecords(
    allBillingRecords,
    createEmptyBillingFilters('', ''),
    billingScopeOptions,
  );
  const billingRecords = filterBillingRecords(
    allBillingRecords,
    appliedFilters,
    billingScopeOptions,
  ).filter((record) => matchesAgreedSituation(agreedValues.byPatient.get(record.id), appliedFilters.situacaoCombinado));
  const billingPage = getBillingPage(billingRecords, {
    currentPage,
    pageSize: BILLING_PAGE_SIZE,
    sortBy,
    sortDirection,
  });
  const {
    totalPages,
    visiblePage,
    visibleStart,
    visibleEnd,
    records: visibleBillingRecords,
  } = billingPage;

  // #292: página além do total (filtro reduziu a lista) volta para a última, na própria renderização.
  const [pagesFor, setPagesFor] = useState(totalPages);
  if (pagesFor !== totalPages) {
    setPagesFor(totalPages);
    setCurrentPage((page) => Math.min(page, totalPages));
  }

  const doctorFilterOptions = getUniqueSortedOptions([
    ...medicalUsers.map((user) => formatPersonName(user.nome)),
    ...billingScopeRecords.map((record) => record.doctorName),
  ]);
  const convenioFilterOptions = getUniqueSortedOptions([
    ...convenios.map((item) => item.descricaoConvenio),
    ...billingScopeRecords.map((record) => record.convenioName),
  ]);
  const hospitalFilterOptions = getUniqueSortedOptions(
    billingScopeRecords
      .map((record) => record.hospitalName)
      .filter((value) => value !== 'Não informado'),
  );
  const procedureFilterOptions = getUniqueSortedOptions(
    billingScopeRecords.flatMap((record) => record.procedures.map((procedure) => procedure.procedimento)),
  );
  const summary = summarizeBillingRecords(billingRecords);
  const checklist = useBillingChecklistDialog(billingRecords, JSON.stringify([session.token, session.user.clinicaId, appliedFilters]));
  const doctorBreakdown = groupBillingByDoctor(billingRecords).slice(0, 5);
  const convenioBreakdown = groupBillingByConvenio(billingRecords).slice(0, 5);
  const selectedRecord = detailRecordId == null
    ? null
    : billingRecords.find((record) => record.id === detailRecordId) ?? null;
  const summaryRecord = summaryRecordId == null
    ? null
    : billingRecords.find((record) => record.id === summaryRecordId) ?? null;
  const lastUpdatedLabel = billingQuery.dataUpdatedAt
    ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(billingQuery.dataUpdatedAt))
    : '';

  // #292: resumo de registro que saiu da lista fecha na própria renderização.
  if (summaryRecordId != null && !billingRecords.some((record) => record.id === summaryRecordId)) {
    setSummaryRecordId(null);
  }

  const clearFilters = () => {
    const nextFilters = createEmptyBillingFilters(defaultDoctorFilter);
    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setCurrentPage(1);
  };

  const normalizeFilters = (value: typeof filters) => ({
    ...value,
    search: value.search.trim(),
    medico: value.medico.trim(),
    convenio: value.convenio.trim(),
    hospital: value.hospital.trim(),
    procedimento: value.procedimento.trim(),
  });
  const hasPendingChanges = !areBillingFiltersEqual(normalizeFilters(filters), appliedFilters);
  // Remover uma etiqueta aplica na hora (a etiqueta mostra um filtro já aplicado).
  const appliedChips = getBillingActiveFilters(appliedFilters, { lockedDoctor: isMedical }).map((chip) => ({
    key: chip.key,
    label: chip.label,
    onRemove: () => {
      setFilters((current) => chip.remove(current));
      setAppliedFilters((current) => chip.remove(current));
      setCurrentPage(1);
    },
  }));

  const applyFilters = () => {
    const nextFilters = normalizeFilters(filters);

    if (areBillingFiltersEqual(nextFilters, appliedFilters)) {
      setCurrentPage(1);
      void billingQuery.refetch();
      agreedValues.refetch();
      return;
    }

    setCurrentPage(1);
    setAppliedFilters(nextFilters);
  };

  const changeSort = (field: BillingSortField) => {
    setCurrentPage(1);
    setSortDirection((currentDirection) => sortBy === field
      ? currentDirection === 'asc' ? 'desc' : 'asc'
      : field === 'paymentDate' ? 'desc' : 'asc');
    setSortBy(field);
  };

  const updateCompetenciaInicio = (value: string) => {
    setFilters((current) => ({
      ...current,
      competenciaInicio: value,
      competenciaFinal: value && current.competenciaFinal && current.competenciaFinal < value
        ? value
        : current.competenciaFinal,
    }));
  };

  const updateCompetenciaFinal = (value: string) => {
    setFilters((current) => ({
      ...current,
      competenciaInicio: value && current.competenciaInicio && current.competenciaInicio > value
        ? value
        : current.competenciaInicio,
      competenciaFinal: value,
    }));
  };

  const openBillingDetail = (recordId: number) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('detalhe', String(recordId));
    setSearchParams(nextParams);
  };

  const closeBillingDetail = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('detalhe');
    setSearchParams(nextParams);
  };

  if (detailRecordId != null) {
    return (
      <BillingDetailView
        record={selectedRecord}
        agreedValues={agreedValues}
        authToken={session.token}
        medicalUserName={session.user.nome}
        isMedical={isMedical}
        isPending={billingQuery.isPending}
        isFetching={billingQuery.isFetching}
        error={billingQuery.error}
        lastUpdatedLabel={lastUpdatedLabel}
        onBack={closeBillingDetail}
        onRefresh={() => { void billingQuery.refetch(); agreedValues.refetch(); }}
      />
    );
  }

  return (
    <section className="workspace billing-workspace billing-list-page" data-tour="billing-overview">
      <BillingDataFormatAlert summary={summary} />

      <BillingFiltersPanel
        filters={filters}
        setFilters={setFilters}
        resultCount={summary.totalRecords}
        doctorOptions={doctorFilterOptions}
        convenioOptions={convenioFilterOptions}
        hospitalOptions={hospitalFilterOptions}
        procedureOptions={procedureFilterOptions}
        medicalUserName={session.user.nome}
        medicalUsersCount={medicalUsers.length}
        conveniosCount={convenios.length}
        isMedical={isMedical}
        isFetching={billingQuery.isFetching}
        onRefresh={() => { void billingQuery.refetch(); agreedValues.refetch(); }}
        onApply={applyFilters}
        onClear={clearFilters}
        onStartMonthChange={updateCompetenciaInicio}
        onEndMonthChange={updateCompetenciaFinal}
        appliedChips={appliedChips}
        hasPendingChanges={hasPendingChanges}
        showAgreedValues={agreedValues.allowed}
      />

      <BillingKpiGrid
        summary={summary}
        pendingChecklistItems={billingRecords.reduce((sum, record) => sum + record.pendingChecklistItems, 0)}
        onOpenChecklist={() => checklist.open()}
      />

      <AgreedValueStrip values={agreedValues} patientIds={billingRecords.map((record) => record.id)} />

      <section className="billing-insights-grid">
        <BillingRankingPanel
          title="Cirurgiões com maior valor informado"
          subtitle="Equipe"
          items={doctorBreakdown}
          emptyLabel="Nenhum cirurgião com faturamento no filtro atual."
        />
        <BillingRankingPanel
          title="Convênios e regime com maior concentração"
          subtitle="Pagadores"
          items={convenioBreakdown}
          emptyLabel="Nenhum convênio ou regime encontrado."
        />
      </section>

      {billingQuery.error && (
        <AlertMessage type="error">
          {billingQuery.error instanceof Error ? billingQuery.error.message : 'Não foi possível carregar o faturamento.'}
        </AlertMessage>
      )}

      <DataPanel className="billing-table-panel" data-tour="billing-results">
        <div className="billing-section-heading">
          <div>
            <span className="eyebrow">Resultados</span>
            <h3>Cirurgias faturadas <span className="billing-results-count">· {summary.totalRecords}</span></h3>
          </div>
          <span className="billing-inline-note">Totais calculados a partir dos campos de pagamento e glosa do cadastro.</span>
          {canReconcile && (
            <Button className="billing-reconcile-trigger" data-tour="billing-reconcile" onClick={() => setReconcileOpen(true)}>
              <FileUp size={16} aria-hidden="true" /> Importar demonstrativo
            </Button>
          )}
        </div>
        <BillingResultsTable
          records={visibleBillingRecords}
          totalRecords={billingRecords.length}
          agreedValues={agreedValues}
          isPending={billingQuery.isPending || (Boolean(appliedFilters.situacaoCombinado) && agreedValues.isPending)}
          sortBy={sortBy}
          sortDirection={sortDirection}
          visibleStart={visibleStart}
          visibleEnd={visibleEnd}
          visiblePage={visiblePage}
          totalPages={totalPages}
          onSortChange={changeSort}
          onPageChange={setCurrentPage}
          onOpenSummary={(record) => setSummaryRecordId(record.id)}
          onOpenDetail={(record) => openBillingDetail(record.id)}
          onOpenChecklist={(record) => checklist.open(record.id)}
        />
      </DataPanel>

      {reconcileOpen && <BillingReconciliationDialog token={session.token} onClose={() => setReconcileOpen(false)} />}
      {checklist.isOpen && <BillingPendingItemsModal records={checklist.records} individual={checklist.individual} onClose={checklist.close} />}
      {summaryRecord && (
        <BillingSummaryModal
          record={summaryRecord}
          agreedValues={agreedValues}
          authToken={session.token}
          onClose={() => setSummaryRecordId(null)}
        />
      )}
    </section>
  );
}
