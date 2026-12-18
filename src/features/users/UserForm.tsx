import { type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import type { IdentityChangedHandler } from '../../shared/identityChange';
import { ChevronLeft, FileText, FileUp, ImagePlus, Plus, Save, Trash2, X } from 'lucide-react';
import type { AuthSession, User, UserFormData } from '../../types';
import { EmailChangeAction } from '../../shared/components/EmailChangeAction';
import { DateInput } from '../../shared/components/DateInput';
import { AlertMessage, Button, CheckboxField, FormPanel, IconButton, SelectField, TextField } from '../../shared/components/ui';
import { SecureFileDownloadButton } from '../../shared/components/SecureFileDownloadButton';
import { focusFirstInvalidFormField } from '../../shared/utils/focusInvalidFormField';
import { downloadUserArquivo } from '../../services';
import {
  BRAZIL_UF_OPTIONS,
  formatPhoneInput,
  isMedicalProfileId,
  MAX_CRM_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  formatPersonName,
  MAX_PHONE_LENGTH,
  MEDICAL_PROFILE_ID,
  PATIENT_PROFILE_ID,
  PROFILE_OPTIONS,
  SUPER_ADMIN_PROFILE_ID,
  TEAM_PROFILE_ID,
  USER_PROFILE_OPTIONS,
} from '../../shared/utils/formatters';
import { UserAvatar } from './UserAvatar';
import { isReadOnlySuperAdmin, PROFILE_DESCRIPTIONS, SUPER_ADMIN_READ_ONLY_MESSAGE } from './userUtils';

type UserFormProps = {
  identitySession: AuthSession;
  onIdentityChanged: IdentityChangedHandler;
  canAccessUsers: boolean;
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
  sessionToken: string;
  setFormData: Dispatch<SetStateAction<UserFormData>>;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onProfilePhotoChange: (event: ChangeEvent<HTMLInputElement>) => void | Promise<void>;
  onRemoveProfilePhoto: () => void;
  onUserFilesChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemovePendingUserFile: (index: number) => void;
  onDeleteUserArquivo: (user: User, arquivoId: number) => void | Promise<void>;
};

// Seções: Dados pessoais (foto, nome, nascimento, telefone) → Acesso (perfil com o que ele acessa, e-mail, ativo) →
// Registro profissional (só médicos). Ações numa barra fixa no rodapé. Só layout: regras e permissões não mudam.
export function UserForm({
  identitySession, onIdentityChanged, canAccessUsers, canUseUserForm, isSuperAdmin, editingId, editingUserDetails, formData,
  formError, formLoading, pendingUserFiles, photoInputKey, userFileInputKey, sessionToken, setFormData, onClose, onSubmit,
  onProfilePhotoChange, onRemoveProfilePhoto, onUserFilesChange, onRemovePendingUserFile, onDeleteUserArquivo,
}: UserFormProps) {
  const readOnly = editingId !== null && isReadOnlySuperAdmin(editingUserDetails?.perfilId, isSuperAdmin);
  const isFormBusy = formLoading || readOnly;
  const assignableProfileOptions = isSuperAdmin
    ? [...USER_PROFILE_OPTIONS, PROFILE_OPTIONS.find((profile) => profile.id === SUPER_ADMIN_PROFILE_ID)!]
    : [...USER_PROFILE_OPTIONS];
  const profileOptions = editingUserDetails?.perfilId === TEAM_PROFILE_ID
    ? [...assignableProfileOptions, PROFILE_OPTIONS.find((profile) => profile.id === TEAM_PROFILE_ID)!]
    : assignableProfileOptions;
  const isMedical = isMedicalProfileId(formData.perfilId);
  const showDocuments = formData.perfilId === MEDICAL_PROFILE_ID && canUseUserForm;
  const profileDescription = PROFILE_DESCRIPTIONS[formData.perfilId];

  return (
    <FormPanel className="module-form-panel user-form-panel" data-tour="users-form">
      <div className="panel-title">
        <div>
          <span className="eyebrow">{readOnly ? 'Consulta' : canAccessUsers ? editingId ? 'Edição' : 'Cadastro' : 'Perfil'}</span>
          <h2>{readOnly ? 'Visualizar usuário' : canAccessUsers ? editingId ? 'Editar usuário' : 'Novo usuário' : 'Meu cadastro'}</h2>
          {editingId !== null && editingUserDetails?.nome && <p className="user-form-name">{formatPersonName(editingUserDetails.nome)}</p>}
        </div>
        {/* Celular: só "‹ Voltar" (o nome acessível continua "Voltar para a lista"). */}
        <Button type="button" variant="ghost" className="user-form-back" onClick={onClose} aria-label="Voltar para a lista">
          <ChevronLeft size={17} />Voltar<span className="user-form-back-suffix"> para a lista</span>
        </Button>
      </div>

      <form className="stack user-form" onSubmit={onSubmit} onInvalid={focusFirstInvalidFormField} aria-busy={formLoading}>
        <fieldset className="user-form-section">
          <legend>Dados pessoais</legend>
          <div className="user-photo-row" data-tour="users-photo">
            <UserAvatar userId={editingId ?? undefined} name={formData.nome || 'Usuário'} photo={formData.fotoPerfil} authToken={sessionToken} size="lg" />
            <div className="user-photo-copy">
              <span className="field-label">Foto do perfil</span>
              {!readOnly && <div className="photo-actions">
                <label className="ghost-button file-action" htmlFor="profile-photo-input">
                  <ImagePlus size={17} />
                  {formData.fotoPerfil ? 'Trocar foto' : 'Adicionar foto'}
                </label>
                {formData.fotoPerfil && (
                  <Button variant="danger-ghost" onClick={onRemoveProfilePhoto}>
                    <Trash2 size={17} />
                    Remover
                  </Button>
                )}
              </div>}
              <span className="file-hint">PNG, JPG ou WEBP até 2 MB.</span>
            </div>
            <input
              key={photoInputKey}
              id="profile-photo-input"
              className="sr-only"
              type="file"
              aria-label="Foto do perfil"
              accept="image/png,image/jpeg,image/webp"
              disabled={isFormBusy}
              onChange={(event) => void onProfilePhotoChange(event)}
            />
          </div>

          <div className="user-form-grid personal-data-fields">
            <TextField
              className="user-form-wide"
              label="Nome completo"
              type="text"
              value={formData.nome}
              onValueChange={(value) => setFormData((current) => ({ ...current, nome: value.slice(0, MAX_NAME_LENGTH) }))}
              maxLength={MAX_NAME_LENGTH}
              disabled={isFormBusy}
              required
            />
            <div className="user-form-date-field">
              <DateInput
                id="user-birth-date"
                label="Data de nascimento"
                value={formData.dataNascimento}
                onChange={(value) => setFormData((current) => ({ ...current, dataNascimento: value }))}
                disabled={isFormBusy}
              />
            </div>
            <TextField
              label="Telefone"
              type="tel"
              value={formData.telefone}
              onFocus={() => setFormData((current) => ({ ...current, telefone: formatPhoneInput(current.telefone) }))}
              onValueChange={(value) => setFormData((current) => ({ ...current, telefone: formatPhoneInput(value) }))}
              inputMode="numeric"
              maxLength={MAX_PHONE_LENGTH}
              placeholder="+55 (81) 99999-9999"
              disabled={isFormBusy}
            />
          </div>
        </fieldset>

        <fieldset className="user-form-section">
          <legend>Acesso</legend>
          <div className="user-form-grid">
            <div data-tour="users-profile">
              <SelectField
                label="Perfil"
                value={formData.perfilId}
                aria-describedby={profileDescription ? 'user-profile-description' : undefined}
                onChange={(event) => {
                  const perfilId = Number(event.target.value);
                  setFormData((current) => ({
                    ...current,
                    perfilId,
                    crm: isMedicalProfileId(perfilId) ? current.crm : '',
                    crmUf: isMedicalProfileId(perfilId) ? current.crmUf : '',
                  }));
                }}
                disabled={isFormBusy || !canAccessUsers}
                required
              >
                {profileOptions.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.nome}
                  </option>
                ))}
              </SelectField>
              {profileDescription && <small id="user-profile-description" className="user-form-hint">{profileDescription}</small>}
            </div>

            <div>
              <TextField
                label="Email"
                type="email"
                readOnly={editingId !== null}
                aria-describedby={editingId !== null ? 'user-email-change-hint' : 'user-email-optional-hint'}
                value={formData.email}
                onValueChange={(value) => setFormData((current) => ({ ...current, email: value.slice(0, MAX_EMAIL_LENGTH) }))}
                maxLength={MAX_EMAIL_LENGTH}
                disabled={isFormBusy || (!canAccessUsers && formData.perfilId === PATIENT_PROFILE_ID)}
              />
              {editingId === null && <small id="user-email-optional-hint" className="user-form-hint">Opcional. Sem email não há convite nem recuperação de senha: para a pessoa entrar, gere uma senha temporária na lista de usuários.</small>}
              {editingId !== null && <small id="user-email-change-hint" className="user-form-hint">O email de autenticação só pode ser alterado pelo titular, com confirmação do novo endereço.</small>}
            </div>
          </div>

          <div className="user-switch">
            <CheckboxField
              className="user-switch-input"
              label="Usuário ativo"
              checked={formData.ativo}
              aria-describedby="user-active-hint"
              onCheckedChange={(checked) => setFormData((current) => ({ ...current, ativo: checked }))}
              disabled={isFormBusy || !canAccessUsers}
            />
            <small id="user-active-hint">Usuários inativos não conseguem entrar nesta clínica.</small>
          </div>
        </fieldset>

        {isMedical && (
          <fieldset className="user-form-section">
            <legend>Registro profissional</legend>
            <div className="user-form-grid medical-registration-fields">
              <TextField
                label="CRM"
                type="text"
                value={formData.crm}
                onValueChange={(value) => setFormData((current) => ({ ...current, crm: value.slice(0, MAX_CRM_LENGTH) }))}
                maxLength={MAX_CRM_LENGTH}
                placeholder="Ex.: 12345"
                disabled={isFormBusy || !canUseUserForm}
                required
              />
              <SelectField
                label="UF do CRM"
                value={formData.crmUf}
                onChange={(event) => setFormData((current) => ({ ...current, crmUf: event.target.value }))}
                disabled={isFormBusy || !canUseUserForm}
                required
              >
                <option value="">Selecione</option>
                {BRAZIL_UF_OPTIONS.map((uf) => (
                  <option key={uf} value={uf}>{uf}</option>
                ))}
              </SelectField>
            </div>

            {showDocuments && (
              <div className="user-documents">
                <span className="field-label">Documentos</span>
                {/* Área de seleção compacta (antes um botão roxo na largura toda). */}
                <label className="user-documents-drop" htmlFor="user-file-input">
                  <FileUp size={20} aria-hidden="true" />
                  <span><strong>Selecionar documentos</strong><small>PDF, Office, imagens, TXT ou CSV até 10 MB.</small></span>
                </label>
                <input
                  key={userFileInputKey}
                  id="user-file-input"
                  className="sr-only"
                  type="file"
                  aria-label="Documentos do médico"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.xls,.xlsx,.txt,.csv,.ppt,.pptx"
                  multiple
                  disabled={isFormBusy}
                  onChange={onUserFilesChange}
                />

                {pendingUserFiles.length > 0 && (
                  <ul className="file-list" aria-label="Documentos a enviar">
                    {pendingUserFiles.map((file, index) => (
                      <li key={`${file.name}-${index}`}>
                        <FileText size={15} />
                        <span>{file.name}</span>
                        <IconButton label="Remover arquivo" tone="muted" className="mini" onClick={() => onRemovePendingUserFile(index)}>
                          <X size={14} />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                )}

                {editingUserDetails?.arquivos?.length ? (
                  <ul className="file-list" aria-label="Documentos enviados">
                    {editingUserDetails.arquivos.map((arquivo) => (
                      <li key={arquivo.id}>
                        <FileText size={15} />
                        <SecureFileDownloadButton
                          fileName={arquivo.nomeOriginal}
                          label={arquivo.nomeOriginal}
                          loadFile={() => downloadUserArquivo(editingUserDetails.id, arquivo.id, sessionToken)}
                        />
                        <IconButton label="Excluir arquivo" tone="muted" className="mini" onClick={() => void onDeleteUserArquivo(editingUserDetails, arquivo.id)}>
                          <Trash2 size={14} />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}
          </fieldset>
        )}

        {formError && <AlertMessage type="error">{formError}</AlertMessage>}
        {readOnly && <AlertMessage type="warning">{SUPER_ADMIN_READ_ONLY_MESSAGE}</AlertMessage>}

        <div className="user-form-actions" role="group" aria-label="Ações do usuário">
          <Button type="button" variant="ghost" onClick={onClose}>{readOnly ? 'Voltar' : 'Cancelar'}</Button>
          {!readOnly && (
            <Button variant="primary" type="submit" disabled={formLoading} data-tour="users-save">
              {editingId ? <Save size={18} /> : <Plus size={18} />}
              {formLoading ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Cadastrar usuário'}
            </Button>
          )}
        </div>
      </form>
      {editingId === identitySession.user.id && <section className="stack">
        <h3>Alterar email de autenticação</h3>
        <EmailChangeAction session={identitySession} onChanged={(message, outcome) => {
          // #286: a sessão continua; o formulário não pode reenviar o email antigo ao salvar.
          if (outcome?.sessionRenewed) setFormData((current) => ({ ...current, email: outcome.email }));
          onIdentityChanged(message, outcome);
        }} />
      </section>}
    </FormPanel>
  );
}
