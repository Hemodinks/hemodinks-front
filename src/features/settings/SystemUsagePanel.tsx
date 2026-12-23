import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download, RefreshCw } from 'lucide-react';
import type { AuthSession } from '../../types';
import { getPlatformUsage } from '../../services';
import { AlertMessage, DataPanel, IconButton, SearchField } from '../../shared/components/ui';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { AuditPagination } from '../audit/AuditPagination';
import { queryKeys } from '../../shared/queryKeys';
import { flushUsage } from '../usage/usageTracker';
import { SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatters';
import {
  MIN_HISTORY_DAYS, STALE_DAYS, USAGE_PAGE_SIZES, USAGE_PERIODS, bucketLabel, paginate, sortBuckets, buildBuckets, clinicBreakdown, defaultUsageDirection, filterItems, formatDay,
  hasShortHistory, historyDays, isStale, lastUseLabel, matchesSearch, periodStart, shareLabel, sortUsageItems, usageDelta,
  type BucketSortField, type UsageDelta, type UsagePeriod, type UsageSortDirection, type UsageSortField, type UsageTypeFilter,
} from './systemUsageModel';
import { exportSystemUsage } from './systemUsageExport';
import './system-usage.css';

type Props = { session: AuthSession; companyName?: string };

const PERIOD_LABEL: Record<UsagePeriod, string> = { 30: '30 dias', 90: '90 dias', 365: '12 meses' };
const TYPE_LABEL = { tela: 'Tela', acao: 'Ação' } as const;
const COLUMNS: Array<{ field: UsageSortField; label: string }> = [
  { field: 'nome', label: 'Tela ou funcionalidade' },
  { field: 'tipo', label: 'Tipo' },
  { field: 'total', label: 'Acessos no período' },
  { field: 'variacao', label: 'Variação' },
  { field: 'ultimoUso', label: 'Último uso' },
];
const BUCKET_COLUMNS: Array<{ field: BucketSortField; label: string }> = [
  { field: 'periodo', label: 'Período' },
  { field: 'acessos', label: 'Acessos' },
];
const TYPE_FILTER_LABEL: Record<UsageTypeFilter, string> = { todos: 'Telas e ações', tela: 'Só telas', acao: 'Só ações' };

function DeltaBadge({ delta }: { delta: UsageDelta }) {
  return <span className={`system-usage-delta is-${delta.tone}`} title={delta.description}>{delta.label}<span className="sr-only"> ({delta.description})</span></span>;
}
const number = (value: number) => value.toLocaleString('pt-BR');

// Só UX: a API devolve 403 para qualquer perfil que não seja SuperAdministrador.
export function SystemUsagePanel({ session, companyName = 'HemoDinks' }: Props) {
  const isSuperAdmin = session.user.perfilId === SUPER_ADMIN_PROFILE_ID;
  const [period, setPeriod] = useState<UsagePeriod>(30);
  const [clinicaId, setClinicaId] = useState<number | null>(null);
  const [type, setType] = useState<UsageTypeFilter>('todos');
  const [onlyStale, setOnlyStale] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  // Padrão nas duas tabelas: do período mais recente para o mais antigo.
  const [sortBy, setSortBy] = useState<UsageSortField>('ultimoUso');
  const [sortDirection, setSortDirection] = useState<UsageSortDirection>('desc');
  const [listPage, setListPage] = useState(1);
  const [listPageSize, setListPageSize] = useState<number>(USAGE_PAGE_SIZES[0]);
  const [bucketSortBy, setBucketSortBy] = useState<BucketSortField>('periodo');
  const [bucketSortDirection, setBucketSortDirection] = useState<UsageSortDirection>('desc');
  const [bucketPage, setBucketPage] = useState(1);
  const [bucketPageSize, setBucketPageSize] = useState<number>(USAGE_PAGE_SIZES[0]);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const inicio = periodStart(period);
  const usageQuery = useQuery({
    queryKey: queryKeys.platformUsage(session.token, inicio, clinicaId),
    // Ao abrir a aba (ou atualizar), envia antes os acessos ainda guardados no navegador, inclusive o da própria
    // aba (contado logo depois de montar), para os números já virem com o uso recente.
    queryFn: async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      await flushUsage();
      return getPlatformUsage({ inicio, clinicaId }, session.token);
    },
    enabled: isSuperAdmin,
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });

  if (!isSuperAdmin) return null;

  const data = usageQuery.data;
  const items = data?.itens ?? [];
  const visible = sortUsageItems(filterItems(items, type, onlyStale).filter((item) => matchesSearch(item, search)), sortBy, sortDirection);
  const buckets = data ? buildBuckets(data.porDia, data.inicio, data.fim) : [];
  const maxBucket = Math.max(1, ...buckets.map((bucket) => bucket.total));
  const maxItem = Math.max(1, ...visible.map((item) => item.total));
  const screens = items.filter((item) => item.tipo === 'tela');
  const actions = items.filter((item) => item.tipo === 'acao');
  const staleCount = items.filter(isStale).length;
  const activeBucket = active == null ? null : buckets[active];
  const listView = paginate(visible, listPage, listPageSize);
  const bucketView = paginate(sortBuckets(buckets, bucketSortBy, bucketSortDirection), bucketPage, bucketPageSize);
  const changeBucketSort = (field: BucketSortField) => {
    setBucketPage(1);
    if (field === bucketSortBy) {
      setBucketSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setBucketSortBy(field);
    setBucketSortDirection('desc');
  };
  // Filtro, busca ou período novo voltam para a primeira página.
  const resetPages = () => { setListPage(1); setBucketPage(1); };
  const hasComparison = Boolean(data?.inicioAnterior);
  const showClinics = data?.clinicaId == null;
  const columnCount = COLUMNS.length + (showClinics ? 1 : 0);
  const shortHistory = data ? hasShortHistory(data.primeiroRegistro, data.hoje) : false;
  const storedDays = data ? historyDays(data.primeiroRegistro, data.hoje) : null;
  const handleExport = async () => {
    if (!data || exporting) return;
    setExporting(true);
    setExportError(false);
    try {
      await exportSystemUsage({
        data, items: visible, companyName, sessionToken: session.token,
        filterLines: [
          `Tipo: ${TYPE_FILTER_LABEL[type]}`,
          ...(onlyStale ? [`Só sem uso há ${STALE_DAYS} dias ou mais`] : []),
          ...(search.trim() ? [`Busca: ${search.trim()}`] : []),
        ],
      });
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };
  const changeSort = (field: UsageSortField) => {
    setListPage(1);
    if (field === sortBy) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortBy(field);
    setSortDirection(defaultUsageDirection(field));
  };

  return (
    <DataPanel>
      <section className="system-usage" aria-labelledby="system-usage-title">
        <div className="system-usage-header" data-tour="system-usage-overview">
          <div className="system-usage-heading">
            <span className="eyebrow">Uso do sistema</span>
            <h2 id="system-usage-title">Telas e funcionalidades mais usadas</h2>
            <p className="system-usage-hint">
              Quantas vezes cada tela foi aberta e cada ação foi usada, por clínica e dia, sem identificar usuários.
              Guardado por {data?.retencaoMeses ?? 13} meses, a partir da ativação da contagem.
            </p>
          </div>
          <div className="system-usage-actions" data-tour="system-usage-actions">
            <IconButton label={exporting ? 'Gerando planilha…' : 'Exportar planilha'} onClick={() => void handleExport()} disabled={!data || exporting}>
              <Download size={18} />
            </IconButton>
            <IconButton label="Atualizar uso do sistema" onClick={() => void usageQuery.refetch()}>
              <RefreshCw size={18} />
            </IconButton>
          </div>
        </div>

        <div className="system-usage-filters" data-tour="system-usage-filters">
          <div className="system-usage-periods" role="group" aria-label="Período">
            {USAGE_PERIODS.map((value) => (
              <button key={value} type="button" className={period === value ? 'active' : ''} aria-pressed={period === value} onClick={() => { setPeriod(value); resetPages(); }}>
                {PERIOD_LABEL[value]}
              </button>
            ))}
          </div>
          <label className="system-usage-field">
            <span>Clínica</span>
            <select value={clinicaId ?? ''} onChange={(event) => { setClinicaId(event.target.value ? Number(event.target.value) : null); resetPages(); }}>
              <option value="">Todas as clínicas</option>
              {(data?.clinicas ?? []).map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.nome}</option>)}
            </select>
          </label>
          <label className="system-usage-field">
            <span>Tipo</span>
            <select value={type} onChange={(event) => { setType(event.target.value as UsageTypeFilter); setListPage(1); }}>
              <option value="todos">Telas e ações</option>
              <option value="tela">Só telas</option>
              <option value="acao">Só ações</option>
            </select>
          </label>
          <label className="system-usage-check">
            <input type="checkbox" checked={onlyStale} onChange={(event) => { setOnlyStale(event.target.checked); setListPage(1); }} />
            Só sem uso há {STALE_DAYS} dias ou mais
          </label>
        </div>

        {usageQuery.isError && <AlertMessage type="error">Não foi possível carregar o uso do sistema.</AlertMessage>}
        {exportError && <AlertMessage type="error">Não foi possível gerar a planilha. Tente novamente.</AlertMessage>}
        {usageQuery.isPending && <p className="system-usage-hint" role="status">Carregando o uso do sistema…</p>}

        {data && <>
          {shortHistory && (
            <AlertMessage type="warning">
              {storedDays == null
                ? 'Ainda não há uso contado. Os números passam a valer depois de algumas semanas de uso.'
                : `Pouco tempo de dados: só ${storedDays} dia(s) contado(s), desde ${formatDay(data.primeiroRegistro!)}. Espere ao menos ${MIN_HISTORY_DAYS} dias antes de decidir tirar uma tela ou funcionalidade.`}
            </AlertMessage>
          )}
          <ul className="system-usage-kpis" aria-label="Resumo do período">
            <li>
              <span>Acessos no período</span><strong>{number(data.total)}</strong>
              <small className="system-usage-kpi-compare">
                {hasComparison
                  ? <><DeltaBadge delta={usageDelta(data.total, data.totalAnterior)} /> contra {formatDay(data.inicioAnterior!)} a {formatDay(data.fimAnterior!)}</>
                  : 'Sem dados do período anterior para comparar'}
              </small>
            </li>
            <li><span>Telas usadas</span><strong>{screens.filter((item) => item.total > 0).length} de {screens.length}</strong></li>
            <li><span>Ações usadas</span><strong>{actions.filter((item) => item.total > 0).length} de {actions.length}</strong></li>
            <li>
              <button type="button" className={`system-usage-kpi-action${onlyStale ? ' is-active' : ''}`} aria-pressed={onlyStale}
                onClick={() => { setOnlyStale((current) => !current); setListPage(1); }}>
                <span>Sem uso há {STALE_DAYS} dias ou mais</span><strong>{staleCount}</strong>
                <small>{onlyStale ? 'Mostrando só estes · clique para ver todos' : 'Clique para listar só estes'}</small>
              </button>
            </li>
          </ul>

          <section className="system-usage-chart-section" aria-labelledby="system-usage-chart-title">
            <h3 id="system-usage-chart-title"><BarChart3 size={19} aria-hidden="true" />
              Acessos por {buckets.length && buckets[0].inicio !== buckets[0].fim ? 'semana' : 'dia'} · {formatDay(data.inicio)} a {formatDay(data.fim)}
            </h3>
            <div className="system-usage-chart" onMouseLeave={() => setActive(null)}>
              <div className="system-usage-axis" aria-hidden="true"><span>{number(maxBucket)}</span><span>0</span></div>
              <div className="system-usage-plot" style={{ gridTemplateColumns: `repeat(${Math.max(1, buckets.length)}, minmax(0, 1fr))` }}>
                {buckets.map((bucket, index) => (
                  <button key={bucket.inicio} type="button" className={`system-usage-bar-slot ${active === index ? 'is-active' : ''}`}
                    aria-label={`${bucketLabel(bucket)}: ${number(bucket.total)} acesso(s)`}
                    onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}>
                    <span className="system-usage-bar" style={{ height: `${bucket.total ? Math.max((bucket.total / maxBucket) * 100, 2) : 0}%` }} aria-hidden="true" />
                  </button>
                ))}
                {activeBucket && (
                  <div className="system-usage-tooltip" role="status" style={{ left: `${((active! + 0.5) / buckets.length) * 100}%` }}>
                    <strong>{bucketLabel(activeBucket)}</strong>
                    <span>{number(activeBucket.total)} acesso(s)</span>
                  </div>
                )}
              </div>
            </div>
            <details className="system-usage-data">
              <summary>Ver dados em tabela</summary>
              <div className="table-wrap">
                <table className="system-usage-data-table" aria-label="Acessos por período">
                  <thead>
                    <tr>
                      {BUCKET_COLUMNS.map((column) => (
                        <SortableTableHeader key={column.field} field={column.field} label={column.label}
                          activeField={bucketSortBy} direction={bucketSortDirection} onSortChange={changeBucketSort} />
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bucketView.rows.map((bucket) => (
                      <tr key={bucket.inicio} className={bucket.total ? undefined : 'is-empty'}>
                        <th scope="row" data-label="Período">{bucketLabel(bucket)}</th>
                        <td data-label="Acessos">{number(bucket.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <AuditPagination label="acessos por período" className="system-usage-pagination" page={bucketView.page} pageSize={bucketPageSize}
                totalItems={buckets.length} busy={false} pageSizes={USAGE_PAGE_SIZES} onPageChange={setBucketPage}
                onPageSizeChange={(size) => { setBucketPageSize(size); setBucketPage(1); }} />
            </details>
          </section>

          <div className="system-usage-table-tools">
            <SearchField label="Buscar tela ou funcionalidade" placeholder="Buscar tela ou funcionalidade" value={search} onValueChange={(value) => { setSearch(value); setListPage(1); }} />
            <label className="system-usage-field system-usage-mobile-sort">
              <span>Ordenar por</span>
              <select value={`${sortBy}:${sortDirection}`} onChange={(event) => {
                const [field, direction] = event.target.value.split(':') as [UsageSortField, UsageSortDirection];
                setSortBy(field);
                setSortDirection(direction);
                setListPage(1);
              }}>
                <option value="ultimoUso:desc">Usados mais recentemente</option>
                <option value="total:desc">Mais acessados</option>
                <option value="total:asc">Menos acessados</option>
                <option value="variacao:desc">Mais cresceram</option>
                <option value="variacao:asc">Mais caíram</option>
                <option value="ultimoUso:asc">Há mais tempo sem uso</option>
                <option value="nome:asc">Nome (A a Z)</option>
                <option value="tipo:asc">Tipo</option>
              </select>
            </label>
            <small className="system-usage-hint" role="status">{visible.length} de {items.length} itens</small>
          </div>

          <div className="table-wrap">
            <table className="system-usage-table" aria-label="Uso por tela e funcionalidade">
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <SortableTableHeader key={column.field} field={column.field} label={column.label}
                      activeField={sortBy} direction={sortDirection} onSortChange={changeSort} />
                  ))}
                  {showClinics && <th scope="col">Clínicas</th>}
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 && <tr><td colSpan={columnCount} className="system-usage-empty">Nada para mostrar com estes filtros.</td></tr>}
                {listView.rows.map((item) => (
                  <tr key={item.chave} className={isStale(item) ? 'is-stale' : undefined}>
                    <td data-label="Tela ou funcionalidade"><strong>{item.nome}</strong></td>
                    <td data-label="Tipo">{TYPE_LABEL[item.tipo]}</td>
                    <td data-label="Acessos no período">
                      <span className="system-usage-amount">
                        <span className="system-usage-amount-track" aria-hidden="true">
                          <span style={{ width: `${(item.total / maxItem) * 100}%` }} />
                        </span>
                        <span className="system-usage-amount-value">
                          <strong>{number(item.total)}</strong>
                          <small>{shareLabel(item.total, data.total)}</small>
                        </span>
                      </span>
                    </td>
                    <td data-label="Variação">
                      {hasComparison ? <DeltaBadge delta={usageDelta(item.total, item.totalAnterior)} /> : <span className="system-usage-muted">Sem dados</span>}
                    </td>
                    <td data-label="Último uso">
                      <span className="system-usage-last">
                        <strong>{lastUseLabel(item)}</strong>
                        {item.ultimoUso && <small>{formatDay(item.ultimoUso)}</small>}
                      </span>
                    </td>
                    {showClinics && (
                      <td data-label="Clínicas">
                        {item.porClinica.length === 0
                          ? <span className="system-usage-muted">Nenhuma</span>
                          : (
                            <details className="system-usage-clinics">
                              <summary>{item.porClinica.length} {item.porClinica.length === 1 ? 'clínica' : 'clínicas'}</summary>
                              <ul aria-label={`Uso de ${item.nome} por clínica`}>
                                {clinicBreakdown(item, data.clinicas).map((clinic) => (
                                  <li key={clinic.clinicaId}><span>{clinic.nome}</span><strong>{number(clinic.total)}</strong></li>
                                ))}
                              </ul>
                            </details>
                          )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visible.length > 0 && (
            <AuditPagination label="telas e funcionalidades" className="system-usage-pagination" page={listView.page} pageSize={listPageSize}
              totalItems={visible.length} busy={false} pageSizes={USAGE_PAGE_SIZES} onPageChange={setListPage}
              onPageSizeChange={(size) => { setListPageSize(size); setListPage(1); }} />
          )}
        </>}
      </section>
    </DataPanel>
  );
}
