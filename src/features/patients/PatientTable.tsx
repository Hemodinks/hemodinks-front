import { useId } from 'react';
import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { getSurgeryStatus, getSurgeryStatusLabel, getSurgeryStatusPillClass } from '../../shared/surgeryStatus';
import { Eye, FileText, MessageSquareText, MoreHorizontal, Pencil, Repeat2, RotateCcw, UserX } from 'lucide-react';
import { IconButton } from '../../shared/components/ui';
import { PopoverMenu } from '../../shared/components/PopoverMenu';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { formatPersonName, toDisplayDate } from '../../shared/utils/formatters';
import type { PatientListProps } from './patientListTypes';

type PatientTableProps = Pick<PatientListProps,
  | 'pacientes' | 'pacientesLoading' | 'sortBy' | 'sortDirection' | 'sessionToken' | 'canEditPatients'
  | 'canDeletePatients' | 'canManageObservacoes' | 'patientReadOnly' | 'onSortChange' | 'onEditPaciente'
  | 'onRepetirCirurgia' | 'onDeletePaciente' | 'onReativarPaciente' | 'onOpenPacienteFiles' | 'onOpenPacienteObservacoes' | 'onSelectPatientInfo'
>;

const COLUMN_COUNT = 9;

// Editar fica direto logo após o nome; ações menos frequentes (inativar/reativar, observações) ficam no menu "⋯"
// no fim da linha. O nome abre as informações adicionais; anexos e observações não lidas viram selos ao lado de
// Editar, só quando existem. A célula do nome só tem o nome (e o selo "Inativo"), para manter o nome da célula.
export function PatientTable(props: PatientTableProps) {
  const patientActionLabel = props.patientReadOnly || !props.canEditPatients ? 'Visualizar' : 'Editar';
  const canOpenObservations = props.canManageObservacoes && !props.patientReadOnly;
  const hasRowMenu = props.canDeletePatients || canOpenObservations || Boolean(props.onRepetirCirurgia);
  const infoHintId = useId();
  const sortHeader = (field: string, label: string) => <SortableTableHeader field={field} label={label} activeField={props.sortBy}
    direction={props.sortDirection} onSortChange={props.onSortChange} />;
  return <div className="table-wrap patients-table-wrap" aria-busy={props.pacientesLoading}>
    <span id={infoHintId} hidden>Abre as informações adicionais do paciente</span>
    <table className="patients-table" role="table" aria-label="Pacientes e cirurgias">
      <thead><tr>
        {sortHeader('nome', 'Paciente')}<th>Ações</th>{sortHeader('data', 'Data da solicitação')}
        {sortHeader('dataAtendimento', 'Cirurgias Consolidadas')}{sortHeader('medico', 'Cirurgião')}
        {sortHeader('status', 'Status Pago')}<th>Tipo de cirurgia</th><th>Status da cirurgia</th>
        <th className="patients-table-menu-col"><span className="sr-only">Mais ações</span></th>
      </tr></thead>
      <tbody>{props.pacientesLoading
        ? <tr><td colSpan={COLUMN_COUNT} className="empty-row"><span role="status">Carregando pacientes...</span></td></tr>
        : props.pacientes.length ? props.pacientes.map((paciente, index) => {
          const unreadObservations = paciente.observacoesNaoLidasCount ?? 0;
          const patientDisplayName = formatPersonName(paciente.nomePaciente);
          const fileCount = paciente.arquivosCount ?? paciente.arquivos.length;
          return <tr key={paciente.id}>
            <td data-label="Paciente"><div className="name-cell">
              <button type="button" className="patient-name-button" title="Ver informações adicionais"
                aria-describedby={infoHintId} onClick={() => props.onSelectPatientInfo(paciente)}>{patientDisplayName}</button>
              {paciente.inativado && <span className="status-pill inactive-soft">Inativo</span>}
            </div></td>
            <td data-label="Ações"><div className="row-actions">
              <IconButton label={`${patientActionLabel} ${patientDisplayName}`} tone="muted" onClick={() => void props.onEditPaciente(paciente)} title={patientActionLabel}
                data-tour={index === 0 ? 'patients-open-first' : undefined}>
                {props.patientReadOnly || !props.canEditPatients ? <Eye size={17} /> : <Pencil size={17} />}</IconButton>
              {(fileCount > 0 || unreadObservations > 0) && <span className="patient-row-badges">
                {fileCount > 0 && <button type="button" className="patient-row-badge" onClick={() => void props.onOpenPacienteFiles(paciente)}
                  title={`${fileCount} ${fileCount === 1 ? 'arquivo anexo' : 'arquivos anexos'}`} aria-label={`Arquivos anexos de ${patientDisplayName}`}>
                  <FileText size={14} aria-hidden="true" />{fileCount}</button>}
                {unreadObservations > 0 && (canOpenObservations
                  ? <button type="button" className="patient-row-badge has-unread-observations" onClick={() => void props.onOpenPacienteObservacoes(paciente)}
                    title={`${unreadObservations} ${unreadObservations === 1 ? 'observação não lida' : 'observações não lidas'}`}
                    aria-label={`Observações não lidas de ${patientDisplayName}`}><MessageSquareText size={14} aria-hidden="true" />{unreadObservations}</button>
                  : <span className="patient-row-badge has-unread-observations" title="Observações não lidas">
                    <MessageSquareText size={14} aria-hidden="true" />{unreadObservations}</span>)}
              </span>}
            </div></td>
            <td data-label="Data da solicitação">{toDisplayDate(paciente.data) || '-'}</td>
            <td data-label="Cirurgias Consolidadas">{toDisplayDate(paciente.dataAtendimento || '') || '-'}</td>
            <td data-label="Cirurgião">{formatPersonName(paciente.medico) || '-'}</td>
            <td data-label="Status Pago"><span className={`status-pill ${paciente.statusPago ? 'ok' : 'warning'}`}>{paciente.statusPago ? 'Pago' : 'Pendente'}</span></td>
            <td data-label="Tipo de cirurgia">{getSurgeryTypeLabel(paciente.tipoCirurgia)}</td>
            <td data-label="Status da cirurgia"><span className={`status-pill ${getSurgeryStatusPillClass(getSurgeryStatus(paciente))}`}>{getSurgeryStatusLabel(getSurgeryStatus(paciente))}</span></td>
            <td data-label="Mais ações" className="patients-table-menu-cell">{hasRowMenu && (
              <PopoverMenu label={`Mais ações de ${patientDisplayName}`} title="Mais ações" triggerClassName="icon-button muted patient-row-menu-trigger"
                trigger={<MoreHorizontal size={18} aria-hidden="true" />} panelLabel={`Ações de ${patientDisplayName}`}>
                <>
                  {canOpenObservations && <button type="button" className="popover-menu-item" aria-label={`Observações de ${patientDisplayName}`}
                    onClick={() => void props.onOpenPacienteObservacoes(paciente)}>
                    <MessageSquareText size={17} aria-hidden="true" />Observações
                    {unreadObservations > 0 && <span className="popover-menu-count">{unreadObservations}</span>}</button>}
                  {props.onRepetirCirurgia && <button type="button" className="popover-menu-item" aria-label={`Repetir cirurgia de ${patientDisplayName}`}
                    onClick={() => props.onRepetirCirurgia?.(paciente)}><Repeat2 size={17} aria-hidden="true" />Repetir cirurgia</button>}
                  {props.canDeletePatients && (paciente.inativado
                    ? <button type="button" className="popover-menu-item" aria-label={`Reativar ${patientDisplayName}`}
                      onClick={() => void props.onReativarPaciente(paciente)}><RotateCcw size={17} aria-hidden="true" />Reativar</button>
                    : <button type="button" className="popover-menu-item is-danger" aria-label={`Inativar ${patientDisplayName}`}
                      onClick={() => void props.onDeletePaciente(paciente)}><UserX size={17} aria-hidden="true" />Inativar</button>)}
                </>
              </PopoverMenu>
            )}</td>
          </tr>;
        }) : <tr><td colSpan={COLUMN_COUNT} className="empty-row"><span role="status">Nenhum paciente encontrado.</span></td></tr>}
      </tbody>
    </table>
  </div>;
}
