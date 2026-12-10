import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { IdentityChangedHandler } from '../../shared/identityChange';
import { useQuery } from '@tanstack/react-query';
import { getUsers } from '../../services';
import { queryClient } from '../../queryClient';
import { queryKeys } from '../../shared/queryKeys';
import {
  formatProfileName,
  getErrorMessage,
} from '../../shared/utils/formatters';
import {
  getPagedItems,
  getPagedTotal,
  getPagedTotalPages,
} from '../../shared/utils/listing';
import type { User } from '../../types';
import { useUserForm } from './useUserForm';
import { useUserList } from './useUserList';
import type { UseUsersDomainOptions } from './usersDomainTypes';
import { useUserFileInputs } from './useUserFileInputs';
import { useUserCrudActions } from './useUserCrudActions';
import { useFormRouteSync, useRecordLoadError } from '../../shared/hooks/useFormRouteSync';

const LIST_CACHE_TIME_MS = 20 * 1000;

export function useUsersDomain({
  session,
  activeView,
  moduleMode,
  canAccessUsers,
  canEditOwnUser,
  isAdmin,
  formRecordId,
  navigateToForm,
  navigateToView,
  persistSession,
  loadDashboardSummary,
  onDeleteCurrentUser,
  onIdentityChanged,
  confirmAction,
}: UseUsersDomainOptions) {
  const userList = useUserList();
  const userForm = useUserForm();
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedInfoUser, setSelectedInfoUser] = useState<User | null>(null);
  const [selectedContactUser, setSelectedContactUser] = useState<User | null>(null);
  const skipProfileAutoOpenRef = useRef(false);
  const userFormRequestRef = useRef(0);

  const {
    setUsers,
    setUsersLoading,
    usersError,
    setUsersError,
    setSuccessMessage,
    currentPage,
    setCurrentPage,
    sortBy,
    sortDirection,
    profileFilter,
    statusFilter,
    pageSize,
    debouncedSearchTerm,
    setUsersTotalItems,
    setUsersTotalPages,
    totalPages,
    resetUserListState,
  } = userList;
  const {
    setFormData,
    editingId,
    setFormLoading,
    setFormError,
    setPhotoInputKey,
    setPendingUserFiles,
    resetUserForm,
  } = userForm;
  const canUseUserForm = isAdmin || (canEditOwnUser && editingId === session?.user.id);
  const userFileInputs = useUserFileInputs({
    setFormData,
    setFormError,
    setPhotoInputKey,
    setPendingFiles: setPendingUserFiles,
  });
  const usersQueryParams = useMemo(() => ({
    page: currentPage,
    pageSize,
    search: debouncedSearchTerm,
    profileId: profileFilter || undefined,
    ativo: statusFilter === '' ? undefined : statusFilter === 'ativos',
    sortBy,
    sortDirection,
  }), [currentPage, pageSize, debouncedSearchTerm, profileFilter, statusFilter, sortBy, sortDirection]);
  const usersQueryEnabled = Boolean(session && !session.user.precisaTrocarSenha && canAccessUsers && activeView === 'users' && moduleMode === 'list');
  const usersQuery = useQuery({
    queryKey: queryKeys.users(session?.token ?? '', usersQueryParams),
    queryFn: () => getUsers(session?.token ?? '', usersQueryParams),
    enabled: usersQueryEnabled,
    staleTime: LIST_CACHE_TIME_MS,
  });
  useEffect(() => {
    setUsersLoading(usersQuery.isFetching);
  }, [setUsersLoading, usersQuery.isFetching]);

  useEffect(() => {
    if (!usersQuery.data) {
      return;
    }

    setUsers(getPagedItems(usersQuery.data));
    setUsersTotalItems(getPagedTotal(usersQuery.data));
    setUsersTotalPages(getPagedTotalPages(usersQuery.data));
    setUsersError('');
  }, [setUsers, setUsersError, setUsersTotalItems, setUsersTotalPages, usersQuery.data]);

  useEffect(() => {
    if (usersQuery.error) {
      setUsersError(getErrorMessage(usersQuery.error));
    }
  }, [setUsersError, usersQuery.error]);

  const refreshUserList = async (forceRefresh = false) => {
    if (!session || session.user.precisaTrocarSenha || !canAccessUsers) {
      return;
    }

    if (forceRefresh) {
      await queryClient.invalidateQueries({ queryKey: queryKeys.usersRoot(session.token), refetchType: 'none' });
    }

    await usersQuery.refetch();
  };
  const [recordLoadError, setRecordLoadError] = useRecordLoadError(activeView === 'users');
  const userCrudActions = useUserCrudActions({
    session,
    canUseUserForm,
    canAccessUsers,
    isAdmin,
    userList,
    userForm,
    userFormRequestRef,
    navigateToUserForm: (recordId) => navigateToForm('users', recordId),
    onRecordLoadError: setRecordLoadError,
    navigateToView,
    persistSession,
    refreshUserList,
    loadDashboardSummary,
    onDeleteCurrentUser,
    confirmAction,
  });

  const cancelUserFormRequest = () => {
    userFormRequestRef.current += 1;
    setFormLoading(false);
  };

  const resetUsersState = () => {
    cancelUserFormRequest();
    resetUserListState();
    setSelectedInfoUser(null);
    setSelectedContactUser(null);
    setShowPasswordModal(false);
    resetUserForm();
  };

  const handlePasswordChanged: IdentityChangedHandler = (message, outcome) => {
    if (!session) {
      return;
    }

    setShowPasswordModal(false);
    onIdentityChanged(message, outcome);
  };

  const openUsersList = () => {
    resetUserFormState({ suppressProfileAutoOpen: true });

    if (!canAccessUsers) {
      navigateToView('dashboard');
      return;
    }

    navigateToView('users');
  };

  const openNewUserForm = () => {
    if (!canAccessUsers || !isAdmin) {
      return;
    }
    navigateToForm('users', null);
  };

  // Opened by the /usuarios/novo route (click, back/forward, reload or shared link).
  const initNewUserForm = () => {
    if (!canAccessUsers || !isAdmin) {
      navigateToView('users', true);
      return;
    }
    cancelUserFormRequest();
    resetUserForm();
    setSuccessMessage('');
  };

  const closeUserForm = () => {
    cancelUserFormRequest();
    resetUserForm();

    if (canAccessUsers) {
      navigateToView('users');
    } else {
      skipProfileAutoOpenRef.current = true;
      navigateToView('dashboard');
    }
  };

  const resetUserFormState = (options?: { suppressProfileAutoOpen?: boolean }) => {
    if (options?.suppressProfileAutoOpen) {
      skipProfileAutoOpenRef.current = true;
    }

    cancelUserFormRequest();
    resetUserForm();
  };

  const openMyProfile = () => {
    if (!session || !canEditOwnUser) {
      return;
    }

    skipProfileAutoOpenRef.current = false;

    void userCrudActions.handleEditUser({
      id: session.user.id,
      nome: session.user.nome,
      email: session.user.email,
      telefone: '',
      cpf: session.user.cpf ?? null,
      crm: session.user.crm ?? null,
      crmUf: session.user.crmUf ?? null,
      fotoPerfil: session.user.fotoPerfil ?? null,
      dataCadastro: '',
      dataNascimento: '',
      ativo: true,
      precisaTrocarSenha: session.user.precisaTrocarSenha,
      perfilId: session.user.perfilId,
      perfilNome: formatProfileName(session.user.perfilId, session.user.perfilNome),
      arquivosCount: 0,
      arquivos: [],
    });
  };

  const refreshUsers = () => {
    void refreshUserList(true);
  };

  // #292: openMyProfile muda a cada renderização; como Effect Event não reexecuta o efeito.
  const openOwnProfile = useEffectEvent(() => openMyProfile());
  const sessionUserId = session?.user.id;
  useEffect(() => {
    if (activeView !== 'profile') {
      skipProfileAutoOpenRef.current = false;
      return;
    }

    if (canEditOwnUser
      && sessionUserId !== undefined
      && !skipProfileAutoOpenRef.current
      && (moduleMode !== 'form' || editingId !== sessionUserId)) {
      openOwnProfile();
    }
  }, [activeView, canEditOwnUser, editingId, moduleMode, sessionUserId]);

  useFormRouteSync({
    active: Boolean(session && !session.user.precisaTrocarSenha && canAccessUsers)
      && activeView === 'users' && moduleMode === 'form',
    recordId: formRecordId,
    openNew: initNewUserForm,
    openRecord: userCrudActions.loadUserForEdit,
    onLeave: cancelUserFormRequest,
  });

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages, setCurrentPage]);

  // Panorama de situação no escopo da lista (vem da API; ausente em respostas antigas).
  const usersSummary = typeof usersQuery.data?.totalAtivos === 'number' && typeof usersQuery.data?.totalInativos === 'number'
    ? { ativos: usersQuery.data.totalAtivos, inativos: usersQuery.data.totalInativos } : null;

  return {
    ...userList,
    usersSummary,
    usersError: usersError || recordLoadError,
    ...userForm,
    ...userFileInputs,
    showPasswordModal,
    setShowPasswordModal,
    selectedInfoUser,
    setSelectedInfoUser,
    selectedContactUser,
    setSelectedContactUser,
    canUseUserForm,
    resetUsersState,
    ...userCrudActions,
    handlePasswordChanged,
    openUsersList,
    openNewUserForm,
    closeUserForm,
    resetUserFormState,
    openMyProfile,
    refreshUsers,
  };
}

export type UsersDomainState = ReturnType<typeof useUsersDomain>;
