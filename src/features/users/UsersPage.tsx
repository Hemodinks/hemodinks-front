import { type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import type { IdentityChangedHandler } from '../../shared/identityChange';
import type { AuthSession, User, UserFormData } from '../../types';
import { UserForm } from './UserForm';
import { UserList } from './UserList';
import type { UserStatusFilter } from './useUserList';
import './users.css';
import './users-mobile.css';

type UsersPageProps = {
  identitySession: AuthSession;
  onIdentityChanged: IdentityChangedHandler;
  moduleMode: 'list' | 'form';
  canAccessUsers: boolean;
  canManageUsers: boolean;
  canUseUserForm: boolean;
  isSuperAdmin: boolean;
  editingId: number | null;
  editingUserDetails: User | null;
  formData: UserFormData;
  formError: string;
  formLoading: boolean;
  pendingUserFiles: File[];
  photoInputKey: number;
  userFileInputKey: number;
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
  setFormData: Dispatch<SetStateAction<UserFormData>>;
  setSearchTerm: (value: string) => void;
  setCurrentPage: (page: number | ((current: number) => number)) => void;
  profileFilter: number | '';
  setProfileFilter: (value: number | '') => void;
  statusFilter: UserStatusFilter;
  setStatusFilter: (value: UserStatusFilter) => void;
  usersSummary: { ativos: number; inativos: number } | null;
  pageSize: number;
  setPageSize: (value: number) => void;
  onSortChange: (field: string) => void;
  closeUserForm: () => void;
  openNewUserForm: () => void;
  handleSubmitUser: (event: FormEvent<HTMLFormElement>) => void;
  handleProfilePhotoChange: (event: ChangeEvent<HTMLInputElement>) => void | Promise<void>;
  handleRemoveProfilePhoto: () => void;
  handleUserFilesChange: (event: ChangeEvent<HTMLInputElement>) => void;
  removePendingUserFile: (index: number) => void;
  handleDeleteUserArquivo: (user: User, arquivoId: number) => void | Promise<void>;
  handleEditUser: (user: User) => void | Promise<void>;
  handleDeleteUser: (user: User) => void | Promise<void>;
  setSelectedInfoUser: (user: User) => void;
  setSelectedContactUser: (user: User) => void;
  refreshUsers: () => void;
};

export function UsersPage({
  identitySession,
  onIdentityChanged,
  moduleMode,
  canAccessUsers,
  canManageUsers,
  canUseUserForm,
  isSuperAdmin,
  editingId,
  editingUserDetails,
  formData,
  formError,
  formLoading,
  pendingUserFiles,
  photoInputKey,
  userFileInputKey,
  users,
  usersLoading,
  usersError,
  successMessage,
  usersTotalItems,
  visibleStart,
  visibleEnd,
  currentPage,
  totalPages,
  searchTerm,
  sortBy,
  sortDirection,
  sessionToken,
  setFormData,
  setSearchTerm,
  setCurrentPage,
  profileFilter,
  setProfileFilter,
  statusFilter,
  setStatusFilter,
  usersSummary,
  pageSize,
  setPageSize,
  onSortChange,
  closeUserForm,
  openNewUserForm,
  handleSubmitUser,
  handleProfilePhotoChange,
  handleRemoveProfilePhoto,
  handleUserFilesChange,
  removePendingUserFile,
  handleDeleteUserArquivo,
  handleEditUser,
  handleDeleteUser,
  setSelectedInfoUser,
  setSelectedContactUser,
  refreshUsers,
}: UsersPageProps) {
  const shouldShowUserForm = moduleMode === 'form' || !canAccessUsers;

  return (
    <section className="workspace" data-tour="users-overview">
      {shouldShowUserForm ? (
        <UserForm
          identitySession={identitySession}
          onIdentityChanged={onIdentityChanged}
          canAccessUsers={canAccessUsers}
          canUseUserForm={canUseUserForm}
          isSuperAdmin={isSuperAdmin}
          editingId={editingId}
          editingUserDetails={editingUserDetails}
          formData={formData}
          formError={formError}
          formLoading={formLoading}
          pendingUserFiles={pendingUserFiles}
          photoInputKey={photoInputKey}
          userFileInputKey={userFileInputKey}
          sessionToken={sessionToken}
          setFormData={setFormData}
          onClose={closeUserForm}
          onSubmit={handleSubmitUser}
          onProfilePhotoChange={handleProfilePhotoChange}
          onRemoveProfilePhoto={handleRemoveProfilePhoto}
          onUserFilesChange={handleUserFilesChange}
          onRemovePendingUserFile={removePendingUserFile}
          onDeleteUserArquivo={handleDeleteUserArquivo}
        />
      ) : (
        <UserList
          users={users}
          usersLoading={usersLoading}
          usersError={usersError}
          successMessage={successMessage}
          usersTotalItems={usersTotalItems}
          visibleStart={visibleStart}
          visibleEnd={visibleEnd}
          currentPage={currentPage}
          totalPages={totalPages}
          searchTerm={searchTerm}
          sortBy={sortBy}
          sortDirection={sortDirection}
          sessionToken={sessionToken}
          canManageUsers={canManageUsers}
          isSuperAdmin={isSuperAdmin}
          onSearchChange={setSearchTerm}
          onPageChange={setCurrentPage}
          profileFilter={profileFilter}
          onProfileFilterChange={setProfileFilter}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          usersSummary={usersSummary}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          onSortChange={onSortChange}
          onRefresh={refreshUsers}
          onOpenNewUserForm={openNewUserForm}
          onEditUser={handleEditUser}
          onDeleteUser={handleDeleteUser}
          onSelectInfoUser={setSelectedInfoUser}
          onSelectContactUser={setSelectedContactUser}
        />
      )}
    </section>
  );
}
