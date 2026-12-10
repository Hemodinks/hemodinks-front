import { useCallback, useState } from 'react';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { PAGE_SIZE } from '../../shared/utils/formatters';
import type { User } from '../../types';

// Itens por página da lista de usuários (a API aceita até 100).
export const USER_PAGE_SIZE_OPTIONS = [10, 25, 50] as const;

export type UserStatusFilter = '' | 'ativos' | 'inativos';

export function useUserList() {
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [sortBy, setSortBy] = useState('recent');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  // Filtro por perfil (enviado à API como profileId; vazio = todos) e itens por página.
  const [profileFilter, setProfileFilterState] = useState<number | ''>('');
  // Situação: '' = todos, 'ativos' ou 'inativos' (enviado à API como ativo=true/false).
  const [statusFilter, setStatusFilterState] = useState<UserStatusFilter>('');
  const [pageSize, setPageSizeState] = useState<number>(PAGE_SIZE);
  const resetUsersPage = useCallback(() => setCurrentPage(1), []);
  const [debouncedSearchTerm] = useDebouncedValue(searchTerm, { onCommit: resetUsersPage });
  const [usersTotalItems, setUsersTotalItems] = useState(0);
  const [usersTotalPages, setUsersTotalPages] = useState(1);

  const setProfileFilter = (value: number | '') => { setProfileFilterState(value); setCurrentPage(1); };
  const setStatusFilter = (value: UserStatusFilter) => { setStatusFilterState(value); setCurrentPage(1); };
  const setPageSize = (value: number) => { setPageSizeState(value); setCurrentPage(1); };

  const totalPages = Math.max(1, usersTotalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const pageEnd = pageStart + pageSize;
  const paginatedUsers = users;
  const visibleStart = usersTotalItems ? pageStart + 1 : 0;
  const visibleEnd = Math.min(pageEnd, usersTotalItems);

  const resetUserListState = () => {
    setUsers([]);
    setUsersError('');
    setUsersTotalItems(0);
    setUsersTotalPages(1);
    setSuccessMessage('');
    setSearchTerm('');
    setCurrentPage(1);
    setSortBy('recent');
    setSortDirection('desc');
    setProfileFilterState('');
    setStatusFilterState('');
    setPageSizeState(PAGE_SIZE);
  };

  return {
    users,
    setUsers,
    usersLoading,
    setUsersLoading,
    usersError,
    setUsersError,
    successMessage,
    setSuccessMessage,
    searchTerm,
    setSearchTerm,
    currentPage,
    setCurrentPage,
    sortBy,
    setSortBy,
    sortDirection,
    setSortDirection,
    profileFilter,
    setProfileFilter,
    statusFilter,
    setStatusFilter,
    pageSize,
    setPageSize,
    debouncedSearchTerm,
    usersTotalItems,
    setUsersTotalItems,
    usersTotalPages,
    setUsersTotalPages,
    totalPages,
    paginatedUsers,
    visibleStart,
    visibleEnd,
    resetUserListState,
  };
}
