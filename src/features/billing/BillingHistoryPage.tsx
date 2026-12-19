import { SurgeryStatusFilter } from '../../shared/components/SurgeryStatusFilter';
import { SurgeryTypeFilter } from '../../shared/components/SurgeryTypeField';
import type { StatusCirurgia } from '../../shared/surgeryStatus';
import { getSurgeryTypeLabel, type TipoCirurgia } from '../../shared/surgeryType';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { sessionEpoch } from '../../services/sessionEpoch';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, CalendarClock, ChevronDown, Download, FileText, History, ReceiptText, Scale, ScrollText, Trash2, TriangleAlert, Upload, Wallet } from 'lucide-react';
import { AlertMessage, Button, DataPanel, IconButton, ToastMessage } from '../../shared/components/ui';
import { deleteBillingHistoryFile, downloadBillingHistoryFile, getBillingHistoryFiles, uploadBillingHistoryFile } from '../../services';
import { downloadBlob } from '../../shared/utils/downloadFile';
import { formatCurrency, toDisplayDate } from '../../shared/utils/formatters';
import { BillingSummaryModal } from './BillingPageComponents';
import { BillingHistoryCharts, BillingHistoryMonthSummary, QuarterlyDashboard } from './BillingHistoryInsights';
import { BillingReceivables } from './BillingReceivables';
import { AgreedValuePanel } from './AgreedValuePanel';
import { DoctorStatementPanel } from './DoctorStatementPanel';
import { AgreedValueCell, AgreedValueFilterFields, AgreedValueStrip } from './AgreedValueParts';
import { matchesAgreedSituation, type AgreedValueFilters } from './agreedValue';
import { useAgreedValues } from './useAgreedValues';
import { buildBillingHistory, getBillingHistoryMonthTone, getBillingQuarterHighlights } from './billingHistory';
import { pluralize } from '../../shared/utils/pluralize';
import { billingHistoryQuery } from './billingHistoryQuery';
import { sortBillingRecords, type BillingDateSortField } from './billingPageUtils';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import type { BillingPageProps } from './billingPageTypes';
import { buildBillingRecords, createEmptyBillingFilters, filterBillingRecords, type BillingRecord } from './billingUtils';
import { useConfirmationDialog } from '../../shared/components/ConfirmationDialog';
import './billing.css';

type BillingHistoryPageProps = BillingPageProps & { canManageFiles: boolean; companyName?: string };

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BillingHistoryPage({ session, isMedical, medicalUsers, canManageFiles, companyName = '' }: BillingHistoryPageProps) {
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [tableSorts, setTableSorts] = useState<Record<string, { sortBy: BillingDateSortField; sortDirection: 'asc' | 'desc' }>>({});
  const dateHeader = (table: string, field: BillingDateSortField, label: string) => (
    <SortableTableHeader field={field} label={label} activeField={tableSorts[table]?.sortBy ?? ''}
      direction={tableSorts[table]?.sortDirection ?? 'desc'} onSortChange={(sortBy) => {
        setTableSorts((current) => ({
          ...current,
          [table]: { sortBy, sortDirection: current[table]?.sortBy === sortBy && current[table].sortDirection === 'desc' ? 'asc' : 'desc' },
        }));
      }} />
  );
  const sortedRecords = (items: BillingRecord[], table: string) => tableSorts[table]
    ? sortBillingRecords(items, tableSorts[table])
    : items;
  const [tipoCirurgia, setTipoCirurgia] = useState<TipoCirurgia | ''>('');
  const [statusCirurgia, setStatusCirurgia] = useState<StatusCirurgia | ''>('');
  const [agreedFilters, setAgreedFilters] = useState<AgreedValueFilters>({ modeloCalculo: '', situacaoCombinado: '' });
  const agreedValues = useAgreedValues(session, agreedFilters.modeloCalculo);
  const [openYears, setOpenYears] = useState<Set<number>>(new Set());
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  // Celular: meses sem cirurgias e sem arquivos ficam recolhidos atrás de um botão (no desktop continuam visíveis).
  const [showEmptyMonths, setShowEmptyMonths] = useState(false);
  const [activeTab, setActiveTab] = useState<'history' | 'charts' | 'receivables' | 'agreed' | 'statement'>('history');
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [summaryRecordId, setSummaryRecordId] = useState<number | null>(null);
  const [showInvalidRecords, setShowInvalidRecords] = useState(false);
  const [busyFileKey, setBusyFileKey] = useState<string | null>(null);
  const [fileMessage, setFileMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const billingQuery = useQuery(billingHistoryQuery(session, isMedical, tipoCirurgia, statusCirurgia));
  const filesQuery = useQuery({
    queryKey: ['billingHistoryFiles', session.token],
    queryFn: () => getBillingHistoryFiles(session.token),
    staleTime: 30 * 1000,
  });
  const records = useMemo(() => filterBillingRecords(
    buildBillingRecords(billingQuery.data ?? []),
    { ...createEmptyBillingFilters('', ''), tipoCirurgia, statusCirurgia },
    {
      restrictToMedicalUser: isMedical,
      currentMedicalUserId: session.user.id,
      currentMedicalUserName: session.user.nome,
    },
  ).filter((record) => matchesAgreedSituation(agreedValues.byPatient.get(record.id), agreedFilters.situacaoCombinado)),
  [billingQuery.data, isMedical, session.user.id, session.user.nome, tipoCirurgia, statusCirurgia, agreedValues.byPatient, agreedFilters.situacaoCombinado]);
  const history = useMemo(() => buildBillingHistory(records), [records]);
  const historyFiles = Array.isArray(filesQuery.data) ? filesQuery.data : [];
  const summaryRecord = summaryRecordId == null
    ? null
    : records.find((record) => record.id === summaryRecordId) ?? null;

  // #292: anos novos (filtro ou carga) reconciliam seleção e expansão na própria renderização.
  const [yearsFor, setYearsFor] = useState<typeof history.years | null>(null);
  if (yearsFor !== history.years) {
    setYearsFor(history.years);
    const newestYear = history.years[0]?.year;
    if (newestYear != null) {
      const availableYears = new Set(history.years.map((year) => year.year));
      setOpenYears((current) => {
        const remainingYears = new Set([...current].filter((year) => availableYears.has(year)));
        return remainingYears.size ? remainingYears : new Set([newestYear]);
      });
      setSelectedYear((current) => current != null && availableYears.has(current) ? current : newestYear);
    }
  }

  const toggleYear = (year: number) => {
    setSelectedYear(year);
    setOpenYears((current) => {
      const next = new Set(current);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });
  };

  const toggleMonth = (year: number, month: number) => {
    const key = `${year}-${month}`;
    setOpenMonth((current) => current === key ? null : key);
  };

  const handleFilesChange = async (year: number, month: number, selectedFiles: FileList | null) => {
    if (!selectedFiles?.length) return;
    const key = `${year}-${month}`;
    setBusyFileKey(key);
    setFileMessage(null);
    try {
      for (const file of Array.from(selectedFiles)) {
        await uploadBillingHistoryFile(session.token, year, month, file);
      }
      await filesQuery.refetch();
      setFileMessage({ type: 'success', text: `${selectedFiles.length} arquivo(s) anexado(s) com sucesso.` });
    } catch (error) {
      setFileMessage({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível anexar o arquivo.' });
    } finally {
      setBusyFileKey(null);
    }
  };

  const handleDownloadFile = async (fileId: number, fileName: string) => {
    const epoch = sessionEpoch();
    const isCurrent = () => mounted.current && epoch === sessionEpoch();
    const key = `download-${fileId}`;
    setBusyFileKey(key);
    setFileMessage(null);
    try {
      const blob = await downloadBillingHistoryFile(session.token, fileId);
      if (isCurrent()) downloadBlob(blob, fileName);
    } catch (error) {
      if (isCurrent()) setFileMessage({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível baixar o arquivo.' });
    } finally {
      if (mounted.current) setBusyFileKey(null);
    }
  };

  // #311: confirmação no Modal do sistema (tema, foco e teclado), não no window.confirm nativo.
  const { confirmAction, confirmationDialog } = useConfirmationDialog();
  const handleDeleteFile = (fileId: number, fileName: string) => confirmAction({
    tone: 'delete',
    title: 'Excluir arquivo?',
    message: `Deseja excluir "${fileName}" do histórico? Esta ação não poderá ser desfeita.`,
    confirmLabel: 'Excluir',
    cancelLabel: 'Cancelar',
    onConfirm: () => deleteFile(fileId),
  });

  const deleteFile = async (fileId: number) => {
    const key = `delete-${fileId}`;
    setBusyFileKey(key);
    setFileMessage(null);
    try {
      await deleteBillingHistoryFile(session.token, fileId);
      await filesQuery.refetch();
      setFileMessage({ type: 'success', text: 'Arquivo excluído com sucesso.' });
    } catch (error) {
      setFileMessage({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível excluir o arquivo.' });
    } finally {
      setBusyFileKey(null);
    }
  };

  return (
    <section className="workspace billing-workspace billing-history-workspace">
      <DataPanel className="billing-history-hero">
        <div className="billing-history-hero-copy">
          <span className="billing-history-icon" aria-hidden="true"><CalendarClock size={22} /></span>
          <div>
            <span className="eyebrow">Faturamento médico</span>
            <h2>Histórico</h2>
            <p>Consulte todas as cirurgias consolidadas organizadas por mês e ano.</p>
          </div>
        </div>
        <div className="billing-history-tabs" data-tour="history-tabs" role="tablist" aria-label="Visualização do histórico">
          <button type="button" role="tab" aria-selected={activeTab === 'history'} className={activeTab === 'history' ? 'is-active' : ''} style={{ '--tab-tint': 'var(--teal)' } as CSSProperties} onClick={() => setActiveTab('history')}>
            <History size={18} />Histórico
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'charts'} className={activeTab === 'charts' ? 'is-active' : ''} style={{ '--tab-tint': 'var(--hue-blue)' } as CSSProperties} onClick={() => setActiveTab('charts')}>
            <BarChart3 size={18} />Gráficos
          </button>
          <button type="button" role="tab" data-tour="history-tab-receivables" aria-selected={activeTab === 'receivables'} className={activeTab === 'receivables' ? 'is-active' : ''} style={{ '--tab-tint': 'var(--amber)' } as CSSProperties} onClick={() => setActiveTab('receivables')}>
            <Wallet size={18} />A receber
          </button>
          {agreedValues.allowed && <button type="button" role="tab" data-tour="history-tab-agreed" aria-selected={activeTab === 'agreed'} className={activeTab === 'agreed' ? 'is-active' : ''} style={{ '--tab-tint': 'var(--hue-violet)' } as CSSProperties} onClick={() => setActiveTab('agreed')}>
            <Scale size={18} />Pago x combinado
          </button>}
          <button type="button" role="tab" data-tour="history-tab-statement" aria-selected={activeTab === 'statement'} className={activeTab === 'statement' ? 'is-active' : ''} style={{ '--tab-tint': 'var(--teal)' } as CSSProperties} onClick={() => setActiveTab('statement')}>
            <ScrollText size={18} />Extrato
          </button>
        </div>
      </DataPanel>

      {activeTab === 'receivables' ? <BillingReceivables token={session.token} /> : activeTab === 'agreed' ? <AgreedValuePanel session={session} />
        : activeTab === 'statement' ? <DoctorStatementPanel session={session} isMedical={isMedical} medicalUsers={medicalUsers} companyName={companyName} /> : <>
      <DataPanel><div className="billing-filter-grid" role="group" aria-label="Filtros do histórico">
        <SurgeryTypeFilter className="filter-field" value={tipoCirurgia} onChange={setTipoCirurgia} />
        <SurgeryStatusFilter className="filter-field" value={statusCirurgia} onChange={setStatusCirurgia} />
        {agreedValues.allowed && <AgreedValueFilterFields filters={agreedFilters}
          onChange={(patch) => setAgreedFilters((current) => ({ ...current, ...patch }))} />}
      </div></DataPanel>
      {!billingQuery.isPending && <AgreedValueStrip values={agreedValues} patientIds={records.map((record) => record.id)} />}

      {billingQuery.error && (
        <AlertMessage type="error">
          {billingQuery.error instanceof Error ? billingQuery.error.message : 'Não foi possível carregar o histórico.'}
        </AlertMessage>
      )}

      {filesQuery.error && (
        <AlertMessage type="error">
          {filesQuery.error instanceof Error ? filesQuery.error.message : 'Não foi possível carregar os arquivos do histórico.'}
        </AlertMessage>
      )}

      {fileMessage && <ToastMessage type={fileMessage.type}>{fileMessage.text}</ToastMessage>}

      {/* Aviso compacto (antes uma faixa amarela larga nas duas abas). */}
      {history.recordsWithoutAttendanceDate.length > 0 && (
        <p className="billing-history-invalid-note" role="status">
          <TriangleAlert size={15} aria-hidden="true" />
          <span className="billing-history-invalid-alert-copy">
            {history.recordsWithoutAttendanceDate.length === 1
              ? '1 cirurgia sem data de consolidação válida ficou fora do histórico.'
              : `${history.recordsWithoutAttendanceDate.length} cirurgias sem data de consolidação válida ficaram fora do histórico.`}
          </span>
          <Button
            className="billing-history-invalid-toggle"
            aria-expanded={showInvalidRecords}
            aria-controls="billing-history-invalid-records"
            onClick={() => setShowInvalidRecords((current) => !current)}
          >
            {showInvalidRecords ? 'Ocultar atendimentos' : 'Ver atendimentos'}
          </Button>
        </p>
      )}

      {showInvalidRecords && history.recordsWithoutAttendanceDate.length > 0 && (
        <DataPanel className="billing-history-invalid-records" id="billing-history-invalid-records">
          <div className="billing-history-section-header">
            <div>
              <span className="eyebrow">Correção necessária</span>
              <h3>Atendimentos sem data de Cirurgias Consolidadas</h3>
              <p>Abra o resumo para identificar o cadastro que precisa ter a data informada.</p>
            </div>
          </div>
          <div className="table-wrap billing-history-invalid-table-wrap">
            <table className="billing-history-invalid-table">
              <thead><tr><th>Paciente</th><th>Cirurgião</th>{dateHeader('invalid', 'requestDate', 'Data da solicitação')}{dateHeader('invalid', 'attendanceDate', 'Cirurgias Consolidadas')}<th>Resumo</th></tr></thead>
              <tbody>
                {sortedRecords(history.recordsWithoutAttendanceDate, 'invalid').map((record) => (
                  <tr key={record.id}>
                    <td data-label="Paciente"><strong>{record.patientName}</strong><span>{getSurgeryTypeLabel(record.paciente.tipoCirurgia)}</span><span>{record.convenioName}</span></td>
                    <td data-label="Cirurgião">{record.doctorName}</td>
                    <td data-label="Data da solicitação">{toDisplayDate(record.paciente.data) || '-'}</td>
                    <td data-label="Cirurgias Consolidadas"><span className="status-pill warning">Não informada</span></td>
                    <td data-label="Resumo"><IconButton label={`Informações resumidas de ${record.patientName}`} title="Informações resumidas" onClick={() => setSummaryRecordId(record.id)}><FileText size={18} /></IconButton></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DataPanel>
      )}

      {billingQuery.isPending || (agreedFilters.situacaoCombinado && agreedValues.isPending) ? (
        <DataPanel><p className="empty-row" role="status">Carregando histórico de faturamento...</p></DataPanel>
      ) : history.years.length === 0 ? (
        <DataPanel><p className="empty-row" role="status">Nenhum faturamento disponível no histórico.</p></DataPanel>
      ) : activeTab === 'charts' ? (
        <BillingHistoryCharts
          year={history.years.find((year) => year.year === selectedYear) ?? history.years[0]}
          years={history.years}
          selectedYear={selectedYear ?? history.years[0].year}
          onChange={setSelectedYear}
        />
      ) : (
        <>
          <QuarterlyDashboard
            year={history.years.find((year) => year.year === selectedYear) ?? history.years[0]}
            years={history.years}
            selectedYear={selectedYear ?? history.years[0].year}
            onChange={setSelectedYear}
          />
          <div className="billing-history-years">
          {history.years.map((yearGroup) => {
            const yearIsOpen = openYears.has(yearGroup.year);
            const yearPanelId = `billing-history-year-${yearGroup.year}`;
            const quarterHighlights = getBillingQuarterHighlights(yearGroup);
            const isEmptyMonth = (month: number, records: number) => records === 0 && openMonth !== `${yearGroup.year}-${month}`
              && !historyFiles.some((file) => file.ano === yearGroup.year && file.mes === month);
            const emptyMonths = yearGroup.months.filter((monthGroup) => isEmptyMonth(monthGroup.month, monthGroup.records.length)).length;
            return (
              <DataPanel className={`billing-history-year ${yearIsOpen ? 'is-open' : ''}`} key={yearGroup.year}>
                <button
                  type="button"
                  className="billing-history-year-toggle"
                  aria-expanded={yearIsOpen}
                  aria-controls={yearPanelId}
                  onClick={() => toggleYear(yearGroup.year)}
                >
                  <span className="billing-history-period"><strong>{yearGroup.year}</strong><small>{pluralize(yearGroup.summary.totalRecords, 'cirurgia', 'cirurgias')}</small></span>
                  <span className="billing-history-totals">
                    <span><Wallet size={16} />{formatCurrency(yearGroup.summary.totalGrossAmount)}</span>
                    <span><ReceiptText size={16} />Líquido {formatCurrency(yearGroup.summary.totalNetAmount)}</span>
                  </span>
                  <ChevronDown className="billing-history-chevron" size={20} aria-hidden="true" />
                </button>

                {yearIsOpen && <>
                  <div id={yearPanelId} className={`billing-history-months ${showEmptyMonths ? '' : 'hides-empty'}`}>
                    {yearGroup.months.map((monthGroup) => {
                      const monthKey = `${yearGroup.year}-${monthGroup.month}`;
                      const monthIsOpen = openMonth === monthKey;
                      const monthPanelId = `billing-history-month-${monthKey}`;
                      const monthTone = getBillingHistoryMonthTone(monthGroup.month, quarterHighlights);
                      return (
                        <section className={`billing-history-month is-${monthTone} ${monthIsOpen ? 'is-open' : ''} ${isEmptyMonth(monthGroup.month, monthGroup.records.length) ? 'is-empty' : ''}`} key={monthKey}>
                          <button
                            type="button"
                            className="billing-history-month-toggle"
                            aria-expanded={monthIsOpen}
                            aria-controls={monthPanelId}
                            onClick={() => toggleMonth(yearGroup.year, monthGroup.month)}
                          >
                            <span className="billing-history-period"><strong>{monthGroup.name}</strong><small>{pluralize(monthGroup.summary.totalRecords, 'cirurgia', 'cirurgias')}</small></span>
                            {/* Destaque com texto (antes só a cor da linha inteira indicava maior/menor do trimestre). */}
                            {monthTone !== 'neutral' && <span className={`billing-history-month-badge is-${monthTone}`}>{monthTone === 'highest' ? 'Maior do trimestre' : 'Menor do trimestre'}</span>}
                            <span className="billing-history-month-value">{formatCurrency(monthGroup.summary.totalGrossAmount)}</span>
                            <ChevronDown className="billing-history-chevron" size={18} aria-hidden="true" />
                          </button>

                          {monthIsOpen && (
                            <div id={monthPanelId} className="billing-history-month-content">
                              <BillingHistoryMonthSummary month={monthGroup} />
                              <div className="billing-history-files">
                                <div className="billing-history-files-heading">
                                  <div><strong>Arquivos do mês</strong><small>Documentos vinculados a {monthGroup.name.toLocaleLowerCase('pt-BR')} de {yearGroup.year}.</small></div>
                                  {canManageFiles && (
                                    <label className={`billing-history-upload ${busyFileKey === monthKey ? 'is-busy' : ''}`}>
                                      <Upload size={16} />
                                      <span>{busyFileKey === monthKey ? 'Enviando...' : 'Anexar arquivos'}</span>
                                      <input
                                        type="file"
                                        multiple
                                        disabled={busyFileKey !== null}
                                        aria-label={`Anexar arquivos em ${monthGroup.name} de ${yearGroup.year}`}
                                        onChange={(event) => {
                                          void handleFilesChange(yearGroup.year, monthGroup.month, event.currentTarget.files);
                                          event.currentTarget.value = '';
                                        }}
                                      />
                                    </label>
                                  )}
                                </div>
                                {historyFiles.filter((file) => file.ano === yearGroup.year && file.mes === monthGroup.month).length === 0 ? (
                                  <p className="billing-history-files-empty">Nenhum arquivo anexado neste mês.</p>
                                ) : (
                                  <ul className="billing-history-file-list">
                                    {historyFiles.filter((file) => file.ano === yearGroup.year && file.mes === monthGroup.month).map((file) => (
                                      <li key={file.id}>
                                        <span><FileText size={17} /><span><strong>{file.nomeOriginal}</strong><small>{formatFileSize(file.tamanhoBytes)} · {new Date(file.dataUpload).toLocaleString('pt-BR')}</small></span></span>
                                        <span className="billing-history-file-actions">
                                          <IconButton label={`Baixar ${file.nomeOriginal}`} disabled={busyFileKey !== null} onClick={() => void handleDownloadFile(file.id, file.nomeOriginal)}><Download size={17} /></IconButton>
                                          {canManageFiles && <IconButton label={`Excluir ${file.nomeOriginal}`} disabled={busyFileKey !== null} onClick={() => handleDeleteFile(file.id, file.nomeOriginal)}><Trash2 size={17} /></IconButton>}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                              {monthGroup.records.length === 0 ? (
                                <p className="billing-history-empty">Nenhum atendimento realizado em {monthGroup.name.toLocaleLowerCase('pt-BR')}.</p>
                              ) : (
                                <div className="table-wrap">
                                  <table className={`billing-table billing-history-table ${agreedValues.allowed ? 'has-agreed-values' : ''}`.trim()}>
                                    <thead><tr><th>Paciente</th><th>Cirurgião</th>{dateHeader(`${yearGroup.year}-${monthGroup.month}`, 'attendanceDate', 'Cirurgias Consolidadas')}<th>Faturado</th><th>Glosa</th><th>Líquido</th>{agreedValues.allowed && <th>Pago x combinado</th>}<th>Status</th><th>Resumo</th></tr></thead>
                                    <tbody>
                                      {sortedRecords(monthGroup.records, `${yearGroup.year}-${monthGroup.month}`).map((record) => (
                                        <tr key={record.id}>
                                          <td data-label="Paciente"><strong>{record.patientName}</strong><span>{getSurgeryTypeLabel(record.paciente.tipoCirurgia)}</span><span>{record.convenioName}</span></td>
                                          <td data-label="Cirurgião">{record.doctorName}</td>
                                          <td data-label="Cirurgias Consolidadas">{record.surgeryDateLabel}</td>
                                          <td data-label="Faturado">{formatCurrency(record.paymentAmount)}</td>
                                          <td data-label="Glosa">{formatCurrency(record.glosaAmount)}</td>
                                          <td data-label="Líquido"><strong>{formatCurrency(record.netAmount)}</strong></td>
                                          {agreedValues.allowed && <td data-label="Pago x combinado"><AgreedValueCell values={agreedValues} patientId={record.id} /></td>}
                                          <td data-label="Status"><span className={`status-pill ${record.status === 'paid' ? 'ok' : record.status === 'pending' ? 'warning' : 'inactive'}`}>{record.statusLabel}</span></td>
                                          <td data-label="Resumo">
                                            <IconButton label={`Informações resumidas de ${record.patientName}`} title="Informações resumidas" onClick={() => setSummaryRecordId(record.id)}><FileText size={18} /></IconButton>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}
                        </section>
                      );
                    })}
                  </div>
                  {emptyMonths > 0 && (
                    <button type="button" className="billing-history-empty-toggle" aria-expanded={showEmptyMonths} aria-controls={yearPanelId}
                      onClick={() => setShowEmptyMonths((current) => !current)}>
                      {showEmptyMonths ? 'Ocultar meses sem cirurgias' : `Mostrar ${pluralize(emptyMonths, 'mês sem cirurgias', 'meses sem cirurgias')}`}
                    </button>
                  )}
                  </>}
              </DataPanel>
            );
          })}
          </div>
        </>
      )}
      </>}

      {summaryRecord && <BillingSummaryModal record={summaryRecord} agreedValues={agreedValues} authToken={session.token} onClose={() => setSummaryRecordId(null)} />}
      {confirmationDialog}
    </section>
  );
}
