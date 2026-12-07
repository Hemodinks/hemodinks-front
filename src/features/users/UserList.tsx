import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ChevronLeft, ChevronRight, CircleCheck, CircleX, Eye, Info, KeyRound, Mail, MoreHorizontal, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { User } from '../../types';
import { AlertMessage, Button, DataPanel, IconButton, SearchField, SelectField, ToastMessage } from '../../shared/components/ui';
import { PopoverMenu } from '../../shared/components/PopoverMenu';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { formatPersonName, formatProfileName, PATIENT_PROFILE_ID, PROFILE_OPTIONS } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { UserAvatar } from './UserAvatar';
import { UserMobileSort } from './UserMobileSort';
import { canGenerateTemporaryPassword } from './TemporaryPasswordAction';
import { TemporaryPasswordDialog } from './TemporaryPasswordDialog';
import { USER_PAGE_SIZE_OPTIONS, type UserStatusFilter } from './useUserList';
import { isReadOnlySuperAdmin } from './userUtils';

type UserListProps = {
  users: User[];
  usersLoading: boolean;
  usersError: string;
  successMessage: string;
  usersTotalItems: number;
  visibleStart: number;
  visibleEnd: number;
  currentPage: number;
  totalPages: number;
  searchTerm: string;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  sessionToken: string;
  canManageUsers: boolean;
  isSuperAdmin?: boolean;
  profileFilter?: number | '';
  pageSize?: number;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number | ((current: number) => number)) => void;
  onProfileFilterChange?: (value: number | '') => void;
  statusFilter?: UserStatusFilter;
  onStatusFilterChange?: (value: UserStatusFilter) => void;
  /** Ativos e inativos no escopo da lista (sem os filtros); sem ele, o cabeçalho mostra só o total. */
  usersSummary?: { ativos: number; inativos: number } | null;
  onPageSizeChange?: (value: number) => void;
  onSortChange: (field: string) => void;
  onRefresh: () => void;
  onOpenNewUserForm: () => void;
  onEditUser: (user: User) => void | Promise<void>;
  onDeleteUser: (user: User) => void | Promise<void>;
  onSelectInfoUser: (user: User) => void;
  onSelectContactUser: (user: User) => void;
};

// Perfis do filtro (paciente não aparece nesta lista).
const FILTER_PROFILES = PROFILE_OPTIONS.filter((profile) => profile.id !== PATIENT_PROFILE_ID);

// Colunas: Nome (com e-mail), Perfil, Situação e Ações no fim. "Editar" fica direto; detalhes, contato, senha
// temporária e exclusão vão para o menu "⋯" (antes eram três botões coloridos no meio da linha e duas colunas de ícones).
export function UserList({
  users, usersLoading, usersError, successMessage, usersTotalItems, visibleStart, visibleEnd, currentPage, totalPages,
  searchTerm, sortBy, sortDirection, sessionToken, canManageUsers, isSuperAdmin = false, profileFilter = '', pageSize = USER_PAGE_SIZE_OPTIONS[0],
  statusFilter = '', onStatusFilterChange, usersSummary = null,
  onSearchChange, onPageChange, onProfileFilterChange, onPageSizeChange, onSortChange, onRefresh, onOpenNewUserForm,
  onEditUser, onDeleteUser, onSelectInfoUser, onSelectContactUser,
}: UserListProps) {
  // A janela de senha temporária fica aqui: o menu "⋯" fecha ao clicar e desmontaria a janela se ela estivesse nele.
  const [passwordUser, setPasswordUser] = useState<User | null>(null);
  const filtered = searchTerm.trim().length > 0 || profileFilter !== '' || statusFilter !== '';
  const title = usersTotalItems ? pluralize(usersTotalItems, 'usuário cadastrado', 'usuários cadastrados')
    : filtered ? 'Nenhum usuário encontrado' : 'Nenhum usuário cadastrado';
  return (
    <DataPanel className="users-list-panel" data-tour="users-list">
      <div className="data-header">
        <div>
          <span className="eyebrow">Usuários</span>
          <h2>{title}</h2>
          {/* Panorama do escopo inteiro: ativos · inativos (o total só aparece quando há filtro, senão repete o título). */}
          {usersSummary && usersSummary.ativos + usersSummary.inativos > 0 && (
            <p className="users-summary">
              {filtered && <span>{pluralize(usersSummary.ativos + usersSummary.inativos, 'usuário', 'usuários')} no total</span>}
              <span className="is-active">{pluralize(usersSummary.ativos, 'ativo', 'ativos')}</span>
              <span className="is-inactive">{pluralize(usersSummary.inativos, 'inativo', 'inativos')}</span>
            </p>
          )}
        </div>

        <div className="table-tools">
          {canManageUsers && (
            <Button variant="primary" className="users-new" onClick={onOpenNewUserForm} data-tour="users-new" aria-label="Novo usuário">
              <Plus size={17} />
              Novo<span className="users-new-suffix"> usuário</span>
            </Button>
          )}
          <IconButton label="Atualizar lista de usuários" onClick={onRefresh} title="Atualizar lista">
            <RefreshCw size={18} />
          </IconButton>
        </div>
      </div>

      {/* Busca e filtro numa linha própria acima da tabela (na barra do título o título quebrava). */}
      <div className="users-filters">
        <div data-tour="users-search"><SearchField label="Buscar usuários" value={searchTerm} onValueChange={onSearchChange} /></div>
        {/* Select compacto (nome acessível sem rótulo visível, como a busca). */}
        {onProfileFilterChange && <select className="users-profile-filter" aria-label="Filtrar por perfil" value={profileFilter}
          onChange={(event) => onProfileFilterChange(event.target.value ? Number(event.target.value) : '')}>
          <option value="">Todos os perfis</option>
          {FILTER_PROFILES.map((profile) => <option key={profile.id} value={profile.id}>{profile.nome}</option>)}
        </select>}
        {onStatusFilterChange && <select className="users-status-filter" aria-label="Filtrar por situação" value={statusFilter}
          onChange={(event) => onStatusFilterChange(event.target.value as UserStatusFilter)}>
          <option value="">Todas as situações</option>
          <option value="ativos">Ativos</option>
          <option value="inativos">Inativos</option>
        </select>}
      </div>

      <UserMobileSort sortBy={sortBy} sortDirection={sortDirection} onSortChange={onSortChange} />
      {successMessage && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{successMessage}</ToastMessage>}
      {usersError && <AlertMessage type="error">{usersError}</AlertMessage>}

      <div className="table-wrap users-table-wrap">
        <table className="users-table">
          <thead>
            <tr>
              <SortableTableHeader field="nome" label="Nome" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
              <SortableTableHeader field="perfil" label="Perfil" activeField={sortBy} direction={sortDirection} onSortChange={onSortChange} />
              <th>Situação</th>
              <th className="users-actions-col">Ações</th>
            </tr>
          </thead>
          <tbody>
            {usersLoading ? (
              <tr><td colSpan={4} className="empty-row">Carregando usuários...</td></tr>
            ) : users.length ? (
              users.map((user) => {
                const displayName = formatPersonName(user.nome);
                const readOnly = isReadOnlySuperAdmin(user.perfilId, isSuperAdmin);
                const canPassword = canGenerateTemporaryPassword(user, canManageUsers, isSuperAdmin);
                return (
                  <tr key={user.id}>
                    <td data-label="Nome">
                      <div className="name-cell users-name-cell">
                        <UserAvatar userId={user.id} name={user.nome} photo={user.fotoPerfil} authToken={sessionToken} size="sm" />
                        <span className="users-name-text">
                          <strong>{displayName}</strong>
                          {user.email && <small>{user.email}</small>}
                        </span>
                      </div>
                    </td>
                    <td data-label="Perfil">{formatProfileName(user.perfilId, user.perfilNome)}</td>
                    <td data-label="Situação">
                      <span className={`status-pill ${user.ativo ? 'ok' : 'inactive-soft'}`}>
                        {user.ativo ? <CircleCheck size={14} /> : <CircleX size={14} />}
                        {user.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td data-label="Ações">
                      <div className="row-actions users-row-actions">
                        {canManageUsers && (readOnly ? (
                          <IconButton label={`Visualizar ${displayName}`} tone="muted" onClick={() => void onEditUser(user)} title="Visualizar">
                            <Eye size={17} />
                          </IconButton>
                        ) : (
                          <IconButton label={`Editar ${displayName}`} tone="muted" onClick={() => void onEditUser(user)} title="Editar">
                            <Pencil size={17} />
                          </IconButton>
                        ))}
                        <PopoverMenu label={`Mais ações de ${displayName}`} title="Mais ações" triggerClassName="icon-button muted users-row-menu-trigger"
                          trigger={<MoreHorizontal size={18} aria-hidden="true" />} panelLabel={`Ações de ${displayName}`}>
                          <>
                            <button type="button" className="popover-menu-item" aria-label={`Detalhes de ${displayName}`} onClick={() => onSelectInfoUser(user)}>
                              <Info size={17} aria-hidden="true" />Detalhes
                            </button>
                            <button type="button" className="popover-menu-item" aria-label={`Contato de ${displayName}`} onClick={() => onSelectContactUser(user)}>
                              <Mail size={17} aria-hidden="true" />Contato
                            </button>
                            {canPassword && <button type="button" className="popover-menu-item" aria-label={`Gerar senha temporária para ${displayName}`}
                              onClick={() => setPasswordUser(user)}>
                              <KeyRound size={17} aria-hidden="true" />Gerar senha temporária
                            </button>}
                            {canManageUsers && !readOnly && <button type="button" className="popover-menu-item is-danger" aria-label={`Excluir ${displayName}`}
                              onClick={() => void onDeleteUser(user)}>
                              <Trash2 size={17} aria-hidden="true" />Excluir
                            </button>}
                          </>
                        </PopoverMenu>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr><td colSpan={4} className="empty-row">{filtered ? 'Nenhum usuário encontrado para os filtros atuais.' : 'Nenhum usuário cadastrado.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Paginação só com mais de uma página; o seletor de itens por página fica enquanto houver o que paginar. */}
      {(totalPages > 1 || pageSize !== USER_PAGE_SIZE_OPTIONS[0]) && <div className="pagination-bar users-pagination">
        <span>{visibleStart}-{visibleEnd} de {usersTotalItems}</span>
        {onPageSizeChange && <SelectField className="users-page-size" label="Por página" value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}>
          {USER_PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}
        </SelectField>}
        {totalPages > 1 && <div className="pagination-actions">
          <IconButton label="Página anterior de usuários" onClick={() => onPageChange((page) => Math.max(1, page - 1))}
            disabled={currentPage === 1} title="Página anterior">
            <ChevronLeft size={18} />
          </IconButton>
          <span className="page-indicator">Página {currentPage} de {totalPages}</span>
          <IconButton label="Próxima página de usuários" onClick={() => onPageChange((page) => Math.min(totalPages, page + 1))}
            disabled={currentPage === totalPages} title="Próxima página">
            <ChevronRight size={18} />
          </IconButton>
        </div>}
      </div>}

      {passwordUser && createPortal(<TemporaryPasswordDialog key={passwordUser.id} user={passwordUser} token={sessionToken}
        onClose={() => setPasswordUser(null)} />, document.body)}
    </DataPanel>
  );
}
