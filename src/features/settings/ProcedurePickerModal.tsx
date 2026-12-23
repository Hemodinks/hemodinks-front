import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { CbhpmFilters } from '../../appTypes';
import { getCbhpmGeral } from '../../services';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { queryKeys } from '../../shared/queryKeys';
import { CBHPM_PAGE_SIZE, getErrorMessage } from '../../shared/utils/formatters';
import { CbhpmLookupModal } from '../patients/CbhpmLookupModal';
import { areCbhpmFiltersSearchable, buildCbhpmQueryFilters, getCbhpmFilterValidationMessage } from '../patients/cbhpmLookupUtils';
import type { AuthSession, CbhpmGeral } from '../../types';

type Props = { session: AuthSession; companyName?: string; onSelect: (procedure: CbhpmGeral) => void; onClose: () => void };

const EMPTY: CbhpmFilters = { codigo: '', procedimento: '', porte: '' };

// Mesma janela de "Selecionar procedimento" de Pacientes, só para escolher um: sem quantidade nem cadastro manual.
export function ProcedurePickerModal({ session, companyName, onSelect, onClose }: Props) {
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ by: string; direction: 'asc' | 'desc' }>({ by: 'procedimento', direction: 'asc' });
  const [applied, applyNow] = useDebouncedValue(filters, { delayMs: 400 });
  const hint = getCbhpmFilterValidationMessage(filters);
  const params = { page, pageSize: CBHPM_PAGE_SIZE, ...buildCbhpmQueryFilters(applied), sortBy: sort.by, sortDirection: sort.direction };
  const query = useQuery({
    queryKey: queryKeys.cbhpm(session.token, params),
    queryFn: () => getCbhpmGeral(session.token, params),
    enabled: areCbhpmFiltersSearchable(applied),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  const total = query.data?.totalItems ?? 0;
  const totalPages = Math.max(1, query.data?.totalPages ?? 1);

  return <CbhpmLookupModal singleChoice items={query.data?.items ?? []} filters={filters} isAdmin canConsult
    loading={query.isPending && query.isFetching} error={query.isError ? getErrorMessage(query.error) : ''} canSearch={!hint} filterHint={hint}
    currentPage={page} totalPages={totalPages} totalItems={total}
    visibleStart={total ? (page - 1) * CBHPM_PAGE_SIZE + 1 : 0} visibleEnd={Math.min(page * CBHPM_PAGE_SIZE, total)}
    sortBy={sort.by} sortDirection={sort.direction}
    onFiltersChange={(next) => { setFilters(next); setPage(1); }} onPageChange={setPage}
    onSortChange={(by) => { setSort((current) => ({ by, direction: current.by === by && current.direction === 'asc' ? 'desc' : 'asc' })); setPage(1); }}
    onRefresh={() => { applyNow(filters); void query.refetch(); }}
    onSelect={(procedure) => onSelect(procedure)} onClose={onClose}
    exportContext={companyName ? { sessionToken: session.token, companyName } : undefined} />;
}
