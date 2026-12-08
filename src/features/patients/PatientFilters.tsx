import type { ReactNode } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { DateInput } from '../../shared/components/DateInput';
import { SurgeryStatusFilter } from '../../shared/components/SurgeryStatusFilter';
import { SurgeryTypeFilter } from '../../shared/components/SurgeryTypeField';
import { Button, MultiSelectComboboxField, SelectField, TextField } from '../../shared/components/ui';
import type { PacienteSituacao } from '../../types';
import type { PatientListProps } from './patientListTypes';
import '../../shared/components/styles/filter-accordion.css';
import './styles/filter-grid.css';
import { MAX_PROCEDURE_LENGTH } from '../../shared/utils/formatterConstants';

type PatientFiltersProps = Pick<PatientListProps,
  'pacienteFilters' | 'medicalUsers' | 'convenios' | 'isAdmin' | 'isTeam' | 'onFiltersChange' | 'onClearFilters'
> & {
  showSituacao?: boolean;
  /** Filtros extras antes dos de pacientes (Auditoria: paciente, ação e período do registro). */
  leading?: ReactNode;
  children?: ReactNode;
  /** Modo controlado (listagem): o botão "Filtros" fica na barra do topo e "Limpar filtros" junto às etiquetas. */
  expanded?: boolean;
  panelId?: string;
  /** Celular: "Ver resultados" no rodapé do painel fecha os filtros. */
  onClose?: () => void;
};

// Também usado na tela de Auditoria (sem "Situação do cadastro" e com filtros extras em leading e children).
export function PatientFilters({ pacienteFilters, medicalUsers, convenios, isAdmin, isTeam, onFiltersChange, onClearFilters,
  showSituacao = true, leading, children, expanded, panelId, onClose }: PatientFiltersProps) {
  const canUseExtendedFilters = isAdmin || isTeam;
  const controlled = expanded !== undefined;
  const grid = (
        <div className="patient-filter-grid" role="group" aria-label="Filtros de pacientes e cirurgias">
          {leading}
          <SurgeryTypeFilter className="filter-field" value={pacienteFilters.tipoCirurgia} onChange={(tipoCirurgia) => onFiltersChange((current) => ({ ...current, tipoCirurgia }))} />
          <SurgeryStatusFilter className="filter-field" value={pacienteFilters.statusCirurgia} onChange={(statusCirurgia) => onFiltersChange((current) => ({ ...current, statusCirurgia }))} />
          {canUseExtendedFilters && <>
            <MultiSelectComboboxField className="filter-field" label="Cirurgião" values={pacienteFilters.medicoUserIds.map(String)}
              options={medicalUsers.map((user) => ({ value: String(user.id), label: user.nome }))}
              onValuesChange={(values) => onFiltersChange((current) => ({ ...current, medicoUserIds: values.map(Number).filter(Number.isInteger) }))}
              disabled={!medicalUsers.length} allOptionLabel={isTeam ? 'Toda a equipe' : 'Todos os cirurgiões'}
              placeholder={medicalUsers.length ? (isTeam ? 'Toda a equipe' : 'Todos os cirurgiões') : 'Nenhum médico disponível'} />
            <MultiSelectComboboxField className="filter-field" label="Convênio" values={pacienteFilters.convenioIds.map(String)}
              options={convenios.map((item) => ({ value: String(item.idConvenio), label: item.descricaoConvenio }))}
              onValuesChange={(values) => onFiltersChange((current) => ({ ...current, convenioIds: values.map(Number).filter(Number.isInteger) }))}
              disabled={!convenios.length} allOptionLabel="Todos os convênios"
              placeholder={convenios.length ? 'Todos os convênios' : 'Nenhum convênio cadastrado'} />
            <TextField className="filter-field patient-filter-procedure" label="Procedimento" type="search" value={pacienteFilters.procedimento}
              onValueChange={(value) => onFiltersChange((current) => ({ ...current, procedimento: value.slice(0, MAX_PROCEDURE_LENGTH) }))} placeholder="Procedimento" maxLength={MAX_PROCEDURE_LENGTH} />
          </>}
          {isAdmin && showSituacao && <SelectField className="filter-field" label="Situação do cadastro" value={pacienteFilters.situacao ?? 'ativos'}
            onChange={(event) => { const situacao = event.target.value as PacienteSituacao; onFiltersChange((current) => ({ ...current, situacao })); }}>
            <option value="ativos">Ativos</option>
            <option value="inativos">Inativos</option>
            <option value="todos">Todos</option>
          </SelectField>}
          <DateInput id="patient-attendance-start-date" className="filter-field" label="Cirurgias Consolidadas - inicial" value={pacienteFilters.dataInicio}
            max={pacienteFilters.dataFinal} onChange={(value) => onFiltersChange((current) => ({ ...current, dataInicio: value }))} />
          <DateInput id="patient-attendance-end-date" className="filter-field" label="Cirurgias Consolidadas - final" value={pacienteFilters.dataFinal}
            max="" min={pacienteFilters.dataInicio || undefined} onChange={(value) => onFiltersChange((current) => ({ ...current, dataFinal: value }))} />
          <DateInput id="patient-request-start-date" className="filter-field" label="Data inicial da solicitação" value={pacienteFilters.dataSolicitacaoInicio}
            max={pacienteFilters.dataSolicitacaoFinal || undefined} onChange={(value) => onFiltersChange((current) => ({ ...current, dataSolicitacaoInicio: value }))} />
          <DateInput id="patient-request-end-date" className="filter-field" label="Data final da solicitação" value={pacienteFilters.dataSolicitacaoFinal}
            min={pacienteFilters.dataSolicitacaoInicio || undefined} onChange={(value) => onFiltersChange((current) => ({ ...current, dataSolicitacaoFinal: value }))} />
          {children}
          {!controlled && <Button className="patient-clear-filters" onClick={onClearFilters}><X size={17} />Limpar filtros</Button>}
        </div>
  );
  return (
    <>
    {controlled
      ? <div id={panelId} className="patient-filters-panel" hidden={!expanded}>{grid}
        {/* Só no celular (CSS): rodapé fixo do painel para limpar e voltar à lista sem rolar até o fim. */}
        {onClose && <div className="patient-filters-footer">
          <Button variant="ghost" onClick={onClearFilters}><X size={16} aria-hidden="true" />Limpar</Button>
          <Button variant="ghost" onClick={onClose}>Ver resultados</Button>
        </div>}
      </div>
      : <details className="billing-filters-accordion patient-filters-accordion">
        <summary className="billing-filters-summary" aria-label="Filtros de pacientes">
          <span className="billing-filters-toggle">Filtros</span>
        </summary>
        <div className="billing-filters-content">{grid}</div>
      </details>}
    {pacienteFilters.pendenciaDataConsolidacao && (
      <p className="patient-pending-filter-chip" role="status">
        <AlertTriangle size={15} aria-hidden="true" />
        <span>Exibindo somente cadastros com ano da data da consolidação fora do período permitido.</span>
        <Button onClick={() => onFiltersChange((current) => ({ ...current, pendenciaDataConsolidacao: false }))}>
          <X size={14} />Remover filtro
        </Button>
      </p>
    )}
    </>
  );
}
