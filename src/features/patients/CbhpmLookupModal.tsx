import { type Dispatch, type SetStateAction, memo, useCallback, useMemo, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Minus, Plus, RefreshCw, X } from 'lucide-react';
import type { CbhpmGeral } from '../../types';
import type { CbhpmFilters } from '../../appTypes';
import { Modal } from '../../shared/components/Modal';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { AlertMessage, Button, IconButton, TextField } from '../../shared/components/ui';
import { formatCurrency } from '../../shared/utils/formatters';
import { normalizeCbhpmCodigo } from './patientUtils';
import { buildCbhpmQueryFilters } from './cbhpmLookupUtils';
import { CbhpmExportError, exportCbhpm, type CbhpmExportFormat } from './export/cbhpmExporter';
import './patients.css';

type CbhpmLookupModalProps = {
  items: CbhpmGeral[];
  filters: CbhpmFilters;
  isAdmin: boolean;
  canConsult: boolean;
  loading: boolean;
  error: string;
  canSearch: boolean;
  filterHint: string;
  currentPage: number;
  totalPages: number;
  totalItems: number;
  visibleStart: number;
  visibleEnd: number;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  onFiltersChange: Dispatch<SetStateAction<CbhpmFilters>>;
  onPageChange: (page: number | ((current: number) => number)) => void;
  onSortChange: (field: string) => void;
  onRefresh: () => void;
  // Quantidade de vezes que o procedimento entra no cadastro (1 a 20), de uma vez só.
  onSelect: (procedimento: CbhpmGeral, quantidade?: number) => void;
  // Escolher um só (Opções → Convênios): sem quantidade e sem cadastro manual.
  singleChoice?: boolean;
  // Com sessão, mostra "Exportar PDF/planilha" de tudo o que bate com os filtros e a ordenação.
  exportContext?: { sessionToken: string; companyName: string };
  onClose: () => void;
};

export const CbhpmLookupModal = memo(function CbhpmLookupModalContent({
  items,
  filters,
  canConsult,
  loading,
  error,
  canSearch,
  filterHint,
  currentPage,
  totalPages,
  totalItems,
  visibleStart,
  visibleEnd,
  sortBy,
  sortDirection,
  onFiltersChange,
  onPageChange,
  onSortChange,
  onRefresh,
  onSelect,
  onClose,
  singleChoice = false,
  exportContext,
}: CbhpmLookupModalProps) {
  const [exporting, setExporting] = useState<CbhpmExportFormat | null>(null);
  const [exportError, setExportError] = useState('');
  const canExport = Boolean(exportContext) && canConsult && canSearch && !loading && totalItems > 0;

  const handleExport = async (format: CbhpmExportFormat) => {
    if (!exportContext || exporting) return;
    setExporting(format);
    setExportError('');
    const query = buildCbhpmQueryFilters(filters);
    const filterLines = [
      query.codigo ? `Código: ${query.codigo}` : null,
      query.procedimento ? `Procedimento: ${query.procedimento}` : null,
      query.porte ? `Porte: ${query.porte}` : null,
    ].filter((line): line is string => line !== null);
    try {
      await exportCbhpm({
        format, query: { ...query, sortBy, sortDirection },
        filterLines: filterLines.length ? filterLines : ['Sem filtros: tabela completa'],
        companyName: exportContext.companyName, sessionToken: exportContext.sessionToken,
      });
    } catch (exportFailure) {
      setExportError(exportFailure instanceof CbhpmExportError ? exportFailure.message : 'Não foi possível gerar o arquivo. Tente novamente.');
    } finally {
      setExporting(null);
    }
  };
  const [manualValidationError, setManualValidationError] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const quantityOf = (key: string) => quantities[key] ?? 1;
  const changeQuantity = (key: string, value: number) =>
    setQuantities(current => ({ ...current, [key]: Math.min(MAX_QUANTITY, Math.max(1, Number.isFinite(value) ? Math.trunc(value) : 1)) }));
  const shouldShowFilterHint = Boolean(filterHint && filterHint !== error);

  const manualValues = useMemo(() => ({
    codigo: normalizeCbhpmCodigo(filters.codigo),
    procedimento: filters.procedimento.trim(),
    porte: filters.porte.trim().toUpperCase(),
  }), [filters.codigo, filters.procedimento, filters.porte]);

  const canAddManual = Boolean(manualValues.procedimento);

  const updateFilter = useCallback((field: keyof CbhpmFilters, value: string) => {
    setManualValidationError('');
    onFiltersChange((current) => ({
      ...current,
      [field]: value,
    }));
  }, [onFiltersChange]);

  const handleAddManual = useCallback(() => {
    if (!manualValues.procedimento) {
      setManualValidationError('Informe a descrição do procedimento para cadastrar manualmente.');
      return;
    }

    if (!canAddManual) {
      return;
    }

    onSelect({
      id: 0,
      codigo: manualValues.codigo,
      procedimento: manualValues.procedimento,
      porte: manualValues.porte || null,
      valorReferencia: null,
    }, quantities.manual ?? 1);
  }, [canAddManual, manualValues, onSelect, quantities.manual]);

  return (
    <Modal titleId="cbhpm-title" className="cbhpm-modal" onClose={onClose}>
        <div className="panel-title">
          <div>
            <span className="eyebrow">CBHPM</span>
            <h2 id="cbhpm-title">Selecionar procedimento</h2>
            <p className="cbhpm-subtitle">{singleChoice ? 'Navegue pela lista ou busque por código, nome ou porte.'
              : 'Busque por código, nome ou porte. Ajuste a quantidade para incluir o mesmo procedimento mais de uma vez.'}</p>
          </div>
          <IconButton label="Fechar seleção de procedimento" title="Fechar" tone="muted" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>

        <div className="cbhpm-filters">
          <TextField
            label="Código"
            type="search"

            autoComplete="on"
            value={filters.codigo}
            onValueChange={(value) => updateFilter('codigo', normalizeCbhpmCodigo(value))}
            placeholder="4070101"
            maxLength={20}
          />
          <TextField
            label="Procedimento"
            type="search"
            autoComplete="on"
            value={filters.procedimento}
            onValueChange={(value) => updateFilter('procedimento', value)}
            placeholder="Consulta"
            maxLength={1000}
          />
          <TextField
            label="Porte"
            type="search"
            autoComplete="off"
            value={filters.porte}
            onValueChange={(value) => updateFilter('porte', value.toUpperCase())}
            placeholder="2B"
            maxLength={10}
          />
          <IconButton
            label="Consultar procedimentos"
            title="Consultar procedimentos"
            onClick={onRefresh}
            disabled={loading || !canConsult || !canSearch}
          >
            <RefreshCw size={18} />
          </IconButton>
        </div>

        {!singleChoice && <div className="manual-procedure-row">
          <span className="manual-procedure-hint">Não encontrou? Use o código, o nome e o porte digitados acima.</span>
          <QuantityStepper label="Quantidade do procedimento manual" value={quantityOf('manual')} disabled={!canAddManual}
            onChange={value => changeQuantity('manual', value)} />
          <Button className="manual-procedure-action" onClick={handleAddManual} disabled={!canAddManual}>
            <Plus size={17} />
            Cadastrar manualmente
          </Button>
        </div>}

        {!canConsult && (
          <AlertMessage type="warning">
            Sua licença não libera a consulta CBHPM. Use o cadastro manual quando necessário.
          </AlertMessage>
        )}
        {manualValidationError && <AlertMessage type="error">{manualValidationError}</AlertMessage>}
        {shouldShowFilterHint && <AlertMessage type="warning">{filterHint}</AlertMessage>}
        {error && <AlertMessage type="error">{error}</AlertMessage>}
        {exportError && <AlertMessage type="error">{exportError}</AlertMessage>}

        {exportContext && canConsult && <div className="cbhpm-export-row">
          <span className="cbhpm-export-hint">Exporta todos os procedimentos da consulta, com os filtros e a ordem atuais.</span>
          <Button className="export-pdf-btn" onClick={() => void handleExport('pdf')} disabled={!canExport || exporting !== null}>
            <FileText size={17} aria-hidden="true" />{exporting === 'pdf' ? 'Gerando...' : 'Exportar PDF'}
          </Button>
          <Button className="export-xlsx-btn" onClick={() => void handleExport('xlsx')} disabled={!canExport || exporting !== null}>
            <FileSpreadsheet size={17} aria-hidden="true" />{exporting === 'xlsx' ? 'Gerando...' : 'Exportar planilha'}
          </Button>
        </div>}

        <div className="table-wrap cbhpm-table-wrap">
          <table className="cbhpm-table">
            <thead>
              <tr>
                <SortableTableHeader field="codigo" label="Código" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
                <SortableTableHeader field="procedimento" label="Procedimento" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
                <SortableTableHeader field="porte" label="Porte" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
                <SortableTableHeader field="valorreferencia" label="Valor referência" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
                <th scope="col">{singleChoice ? 'Ação' : 'Quantidade'}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="empty-row">Carregando procedimentos...</td>
                </tr>
              ) : items.length ? (
                items.map((item) => {
                  const key = String(item.id);
                  const quantity = quantityOf(key);
                  const codigo = normalizeCbhpmCodigo(item.codigo) || item.codigo;
                  return (
                    <tr key={item.id}>
                      <td data-label="Código">{codigo}</td>
                      <td data-label="Procedimento">{item.procedimento}</td>
                      <td data-label="Porte">{item.porte ? <span className="cbhpm-porte">{item.porte}</span> : '-'}</td>
                      <td data-label="Valor referência" className="cbhpm-value">{formatCurrency(item.valorReferencia)}</td>
                      <td data-label={singleChoice ? 'Ação' : 'Adicionar'}>
                        <div className="cbhpm-add">
                          {!singleChoice && <QuantityStepper label={`Quantidade de ${codigo}`} value={quantity} onChange={value => changeQuantity(key, value)} />}
                          <Button className="select-procedure-action" aria-label={singleChoice ? `Escolher ${codigo}` : undefined} onClick={() => onSelect(item, quantity)}>
                            <CheckCircle2 size={17} />
                            {singleChoice ? 'Escolher' : quantity > 1 ? `Adicionar ${quantity}×` : 'Adicionar'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="empty-row">Nenhum procedimento encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar cbhpm-pagination">
          <span>
            {visibleStart}-{visibleEnd} de {totalItems}
          </span>
          <div className="pagination-actions">
            <IconButton
              label="Página anterior"
              onClick={() => onPageChange((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft size={18} />
            </IconButton>
            <span className="page-indicator">Página {currentPage} de {totalPages}</span>
            <IconButton
              label="Próxima página"
              onClick={() => onPageChange((page) => Math.min(totalPages, page + 1))}
              disabled={currentPage === totalPages}
            >
              <ChevronRight size={18} />
            </IconButton>
          </div>
        </div>
      </Modal>
  );
});

const MAX_QUANTITY = 20;

// Controle compacto "− 1 +": digitar também funciona (1 a 20).
function QuantityStepper({ label, value, disabled, onChange }: { label: string; value: number; disabled?: boolean; onChange: (value: number) => void }) {
  return (
    <span className="cbhpm-quantity" role="group" aria-label={label}>
      <button type="button" aria-label="Diminuir quantidade" onClick={() => onChange(value - 1)} disabled={disabled || value <= 1}>
        <Minus size={14} aria-hidden="true" />
      </button>
      <input type="number" inputMode="numeric" min={1} max={MAX_QUANTITY} value={value} disabled={disabled} aria-label={label}
        onChange={event => onChange(Number(event.target.value))} onFocus={event => event.target.select()} />
      <button type="button" aria-label="Aumentar quantidade" onClick={() => onChange(value + 1)} disabled={disabled || value >= MAX_QUANTITY}>
        <Plus size={14} aria-hidden="true" />
      </button>
    </span>
  );
}
