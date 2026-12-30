import { CheckCircle2, ChevronLeft, ChevronRight, CircleCheck, CircleX, Pencil, Plus, RefreshCw, Trash2, UsersRound } from 'lucide-react';
import type { MedicalGroup } from '../../types';
import { AlertMessage, Button, DataPanel, IconButton, SearchField, ToastMessage } from '../../shared/components/ui';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { formatPersonName } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { MobileSort } from '../../shared/components/MobileSort';

const SORT_OPTIONS: [string, string][] = [['recent', 'Mais recentes'], ['nome', 'Grupo'], ['membros', 'Membros'], ['ativo', 'Situação']];

type MedicalGroupListProps = {
  groups: MedicalGroup[];
  groupsLoading: boolean;
  groupsError: string;
  successMessage: string;
  totalItems: number;
  visibleStart: number;
  visibleEnd: number;
  currentPage: number;
  totalPages: number;
  searchTerm: string;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  onSearchChange: (value: string) => void;
  onPageChange: (page: number | ((current: number) => number)) => void;
  onSortChange: (field: string) => void;
  onOpenNewForm: () => void;
  onEditGroup: (group: MedicalGroup) => void | Promise<void>;
  onDeleteGroup: (group: MedicalGroup) => void | Promise<void>;
  onRefresh: () => void;
};

// "3 · Ana Costa, Carla Souza e mais 1" (antes as colunas "Médicos" e "Membros" repetiam a mesma informação).
export function membersSummary(group: MedicalGroup) {
  const names = group.membros.map((member) => formatPersonName(member.nome));
  if (!group.membrosCount) return 'Nenhum médico';
  const shown = names.slice(0, 2).join(', ');
  const rest = group.membrosCount - Math.min(names.length, 2);
  return `${group.membrosCount} · ${shown}${rest > 0 ? ` e mais ${rest}` : ''}`;
}

export function MedicalGroupList({
  groups, groupsLoading, groupsError, successMessage, totalItems, visibleStart, visibleEnd, currentPage, totalPages,
  searchTerm, sortBy, sortDirection, onSearchChange, onPageChange, onSortChange, onOpenNewForm, onEditGroup, onDeleteGroup, onRefresh,
}: MedicalGroupListProps) {
  const searching = searchTerm.trim().length > 0;
  // Sem grupos e sem busca: explica para que serve o grupo e oferece o cadastro (antes, tabela vazia + "0-0 de 0").
  const emptyClinic = !groupsLoading && !groupsError && totalItems === 0 && !searching;
  return (
    <DataPanel className="medical-groups-panel">
      <div className="data-header" data-tour="medical-groups-overview">
        <div>
          <span className="eyebrow">Grupos médicos</span>
          <h2>{totalItems ? pluralize(totalItems, 'grupo cadastrado', 'grupos cadastrados') : 'Nenhum grupo cadastrado'}</h2>
        </div>

        <div className="table-tools">
          <Button variant="primary" className="medical-groups-new" onClick={onOpenNewForm} aria-label="Novo grupo médico" data-tour="medical-groups-new">
            <Plus size={17} />
            Novo<span className="medical-groups-new-suffix"> grupo médico</span>
          </Button>
          <div className="medical-groups-search"><SearchField label="Buscar grupos médicos" value={searchTerm} onValueChange={onSearchChange} /></div>
          <IconButton label="Atualizar lista de grupos médicos" onClick={onRefresh} title="Atualizar lista">
            <RefreshCw size={18} />
          </IconButton>
        </div>
      </div>
      {!emptyClinic && <MobileSort sortBy={sortBy} sortDirection={sortDirection} onSortChange={onSortChange} options={SORT_OPTIONS} className="medical-groups-mobile-sort" />}

      {successMessage && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{successMessage}</ToastMessage>}
      {groupsError && <AlertMessage type="error">{groupsError}</AlertMessage>}

      {emptyClinic ? (
        <div className="medical-groups-empty">
          <span className="medical-groups-empty-icon" aria-hidden="true"><UsersRound size={24} /></span>
          <strong>Nenhum grupo médico cadastrado</strong>
          <p>Grupos reúnem médicos para avisá-los de uma vez: na agenda, um grupo ativo pode ser escolhido como destinatário das notificações.</p>
          <Button variant="primary" className="medical-groups-new" onClick={onOpenNewForm}><Plus size={17} />Novo grupo médico</Button>
        </div>
      ) : (
        <div className="table-wrap medical-groups-table-wrap">
          <table className="users-table medical-groups-table">
            <thead>
              <tr>
                <SortableTableHeader field="nome" label="Grupo" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
                <SortableTableHeader field="membros" label="Membros" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
                <SortableTableHeader field="ativo" label="Situação" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
                <th className="medical-groups-actions-col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {groupsLoading ? (
                <tr><td colSpan={4} className="empty-row">Carregando grupos médicos...</td></tr>
              ) : groups.length ? (
                groups.map((group) => (
                  <tr key={group.id}>
                    <td data-label="Grupo"><strong className="medical-group-name">{group.nome}</strong></td>
                    <td data-label="Membros">
                      <span className="medical-group-members-preview" title={group.membros.map((member) => formatPersonName(member.nome)).join(', ')}>
                        {membersSummary(group)}
                      </span>
                    </td>
                    <td data-label="Situação">
                      <span className={`status-pill ${group.ativo ? 'ok' : 'inactive-soft'}`}>
                        {group.ativo ? <CircleCheck size={14} /> : <CircleX size={14} />}
                        {group.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td data-label="Ações">
                      <div className="row-actions">
                        <IconButton label={`Editar ${group.nome}`} tone="muted" onClick={() => void onEditGroup(group)} title="Editar">
                          <Pencil size={17} />
                        </IconButton>
                        <IconButton label={`Excluir ${group.nome}`} tone="danger" onClick={() => void onDeleteGroup(group)} title="Excluir">
                          <Trash2 size={17} />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={4} className="empty-row">{searching ? `Nenhum grupo médico encontrado para "${searchTerm.trim()}".` : 'Nenhum grupo médico encontrado.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && <div className="pagination-bar">
        <span>{visibleStart}-{visibleEnd} de {totalItems}</span>
        <div className="pagination-actions">
          <IconButton label="Página anterior de grupos médicos" onClick={() => onPageChange((page) => Math.max(1, page - 1))}
            disabled={currentPage === 1} title="Página anterior">
            <ChevronLeft size={18} />
          </IconButton>
          <span className="page-indicator">Página {currentPage} de {totalPages}</span>
          <IconButton label="Próxima página de grupos médicos" onClick={() => onPageChange((page) => Math.min(totalPages, page + 1))}
            disabled={currentPage === totalPages} title="Próxima página">
            <ChevronRight size={18} />
          </IconButton>
        </div>
      </div>}
    </DataPanel>
  );
}
