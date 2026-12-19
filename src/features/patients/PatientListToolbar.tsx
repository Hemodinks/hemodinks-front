import { useState } from 'react';
import { ChevronDown, Download, FileText, FileUp, Plus, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { PacienteExportScope } from '../../appTypes';
import { Button, IconButton, SearchField, SelectField } from '../../shared/components/ui';
import { PopoverMenu } from '../../shared/components/PopoverMenu';
import { PatientImportDialog } from './PatientImportDialog';
import type { PatientListProps } from './patientListTypes';

type PatientListToolbarProps = Pick<PatientListProps,
  | 'pacientesTotalItems' | 'canCreatePatients' | 'canImportPatients' | 'sessionToken' | 'pacienteSearchTerm' | 'pacienteExportScope'
  | 'pacienteExportLoading' | 'pacientesLoading' | 'isAdmin' | 'isTeam' | 'onOpenNewPacienteForm' | 'onSearchChange'
  | 'onRefresh' | 'onImported' | 'onExportScopeChange' | 'onExportPacientes'
> & {
  filtersOpen: boolean;
  filtersPanelId: string;
  activeFilterCount: number;
  onToggleFilters: () => void;
};

// Uma linha só: novo paciente, busca, filtros, exportação e atualizar. Os filtros abrem abaixo e a exportação
// (escopo, PDF e planilha) abre num painel, liberando a faixa acima da tabela.
export function PatientListToolbar(props: PatientListToolbarProps) {
  const [importOpen, setImportOpen] = useState(false);
  const exporting = props.pacienteExportLoading !== null;
  const hasCriteria = props.activeFilterCount > 0 || props.pacienteSearchTerm.trim().length > 0;
  return (
    <div className="data-header">
      <div className="patient-list-heading">
        <div>
          <span className="eyebrow">Cadastro de pacientes</span>
          <h2>{props.pacientesTotalItems} {hasCriteria ? (props.pacientesTotalItems === 1 ? 'encontrado' : 'encontrados') : (props.pacientesTotalItems === 1 ? 'cadastrado' : 'cadastrados')}</h2>
          {hasCriteria && <p className="patient-list-scope">Resultado da busca e dos filtros aplicados.</p>}
        </div>
        {props.canImportPatients && (
          <Button className="patient-import-trigger" data-tour="patients-import" onClick={() => setImportOpen(true)}><FileUp size={17} aria-hidden="true" />Importar planilha</Button>
        )}
        {importOpen && <PatientImportDialog token={props.sessionToken} onImported={props.onImported} onClose={() => setImportOpen(false)} />}
      </div>
      <div className="table-tools">
        {props.canCreatePatients && (
          <Button onClick={props.onOpenNewPacienteForm} data-tour="patients-new" aria-label="Novo paciente"><Plus size={17} />Novo<span className="patients-new-suffix"> paciente</span></Button>
        )}
        <div data-tour="patients-search">
          <SearchField label="Buscar pacientes" value={props.pacienteSearchTerm} onValueChange={props.onSearchChange} />
        </div>
        <button type="button" className="ghost-button patient-filters-toggle" aria-label={`Filtros de pacientes${props.activeFilterCount > 0 ? ` (${props.activeFilterCount} ativos)` : ''}`} aria-expanded={props.filtersOpen}
          aria-controls={props.filtersPanelId} onClick={props.onToggleFilters}>
          <SlidersHorizontal size={17} aria-hidden="true" />Filtros
          {props.activeFilterCount > 0 && <span className="patient-filters-count" aria-hidden="true">{props.activeFilterCount}</span>}
          <ChevronDown size={16} aria-hidden="true" className={`patient-toolbar-chevron ${props.filtersOpen ? 'is-open' : ''}`} />
        </button>
        <PopoverMenu label="Exportar" triggerClassName="ghost-button patient-export-trigger" disabled={props.pacientesLoading} dataTour="patients-export"
          trigger={<><Download size={17} aria-hidden="true" />Exportar<ChevronDown size={16} aria-hidden="true" /></>}
          panelLabel="Exportações da listagem" panelClassName="patient-export-panel">
          <div className="patient-export-actions" data-tour="patients-export-options">
            <SelectField
              className="export-scope-field"
              label="Escopo da exportação"
              disabled={exporting || props.pacientesLoading}
              value={props.pacienteExportScope}
              onChange={(event) => props.onExportScopeChange(event.target.value as PacienteExportScope)}
            >
              <option value="all">Todos os pacientes</option>
              {(props.isAdmin || props.isTeam) && <option value="doctor">Cirurgiões selecionados</option>}
              <option value="visible">Dados da tela</option>
            </SelectField>
            <Button className="export-pdf-btn" onClick={() => void props.onExportPacientes('pdf')} disabled={exporting || props.pacientesLoading}>
              <FileText size={17} />{props.pacienteExportLoading === 'pdf' ? 'Gerando...' : 'Exportar PDF'}
            </Button>
            <Button className="export-xlsx-btn" onClick={() => void props.onExportPacientes('xlsx')} disabled={exporting || props.pacientesLoading}>
              <Download size={17} />{props.pacienteExportLoading === 'xlsx' ? 'Gerando...' : 'Exportar Planilha'}
            </Button>
            <p className="patient-export-hint">Exporte a listagem conforme o escopo selecionado.</p>
          </div>
        </PopoverMenu>
        <IconButton label="Atualizar lista de pacientes" onClick={props.onRefresh} disabled={props.pacientesLoading} title="Atualizar lista"><RefreshCw size={18} /></IconButton>
        <span className="patient-export-feedback" role="status">{exporting
          ? `Gerando ${props.pacienteExportLoading === 'pdf' ? 'PDF' : 'planilha Excel'} da listagem…` : ''}</span>
      </div>
    </div>
  );
}
