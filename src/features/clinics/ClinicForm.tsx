import type { ChangeEvent, Dispatch, FormEvent, SetStateAction } from 'react';
import { ChevronLeft, ImagePlus, Save, Trash2 } from 'lucide-react';
import type { AuthSession, PlatformClinic } from '../../types';
import { CompanyLogo } from '../../shared/components/CompanyLogo';
import { PasswordInput } from '../../shared/components/PasswordInput';
import { Button, DataPanel, TextField } from '../../shared/components/ui';
import { formatPhoneInput, MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from '../../shared/utils/formatters';
import { focusFirstInvalidFormField } from '../../shared/utils/focusInvalidFormField';
import { ClinicTeamsPanel } from '../settings/TeamAdminPanel';
import { CLINIC_MODULE_OPTIONS, MAX_ADMIN_PASSWORD_LENGTH, MAX_BRAZIL_MOBILE_MASK_LENGTH, MAX_CLINIC_NAME_LENGTH, MAX_CLINIC_SLUG_LENGTH, MAX_USER_LIMIT, type ClinicFormData } from './clinicFormModel';
import { ClinicFormTeamFields } from './ClinicFormTeamFields';
import { formatDay } from './clinicDisplay';
import { CnpjField } from './CnpjField';

type Props = {
  session: AuthSession;
  isSuperAdmin: boolean;
  editing: PlatformClinic | null;
  form: ClinicFormData;
  setForm: Dispatch<SetStateAction<ClinicFormData>>;
  photoPreview: string | null;
  setPhotoPreview: (value: string | null) => void;
  saving: boolean;
  passwordError?: boolean;
  onPhotoChange: (event: ChangeEvent<HTMLInputElement>) => void | Promise<void>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onClose: () => void;
};

// Seções: Identidade → Plano e assinatura (só leitura para o Administrador; #444) → Situação (SuperAdministrador) →
// Administrador principal → Equipes (lista e "Adicionar equipe" juntas). Ações numa barra fixa no rodapé.
export function ClinicForm({ session, isSuperAdmin, editing, form, setForm, photoPreview, setPhotoPreview, saving, passwordError, onPhotoChange, onSubmit, onClose }: Props) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!event.currentTarget.checkValidity()) {
      event.preventDefault();
      return;
    }
    void onSubmit(event);
  };
  const set = (patch: Partial<ClinicFormData>) => setForm((current) => ({ ...current, ...patch }));
  const modulesLabel = form.plano === 'Parcial'
    ? CLINIC_MODULE_OPTIONS.filter((module) => form.modulosLiberados.includes(module.value)).map((module) => module.label).join(', ') || 'Nenhum'
    : 'Todos os módulos do plano';

  return (
    <DataPanel className="clinic-form-panel" data-tour="clinics-form">
      <div className="panel-title">
        <div><span className="eyebrow">{editing ? 'Edição' : 'Nova clínica'}</span><h2>{editing ? `Editar ${editing.nome}` : 'Cadastrar clínica'}</h2></div>
        <Button type="button" variant="ghost" className="clinic-form-back" aria-label={isSuperAdmin ? 'Voltar para a lista' : 'Voltar'} onClick={onClose}>
          <ChevronLeft size={17} aria-hidden="true" />Voltar{isSuperAdmin && <span className="clinic-form-back-suffix"> para a lista</span>}</Button>
      </div>
      <form className="clinic-form" onSubmit={handleSubmit} onInvalid={focusFirstInvalidFormField}>
        <fieldset className="clinic-form-section" data-tour="clinics-identity">
          <legend>Identidade</legend>
          <div className="clinic-brand-editor">
            <CompanyLogo companyName={form.nome || 'Clínica'} photo={photoPreview} className="clinic-brand-photo" />
            <div className="clinic-brand-actions">
              <span className="field-label">Logo da clínica</span>
              <div className="clinic-brand-buttons">
                <label className="ghost-button file-action" htmlFor="clinic-photo-input"><ImagePlus size={17} />{photoPreview ? 'Trocar logo' : 'Selecionar logo'}</label>
                <input id="clinic-photo-input" className="sr-only" type="file" aria-label="Logo da clínica" accept="image/png,image/jpeg,image/webp" onChange={(event) => void onPhotoChange(event)} />
                {photoPreview && <Button variant="danger-ghost" onClick={() => { set({ fotoClinica: '' }); setPhotoPreview(null); }}><Trash2 size={16} />Remover</Button>}
              </div>
              <span className="file-hint">PNG, JPG ou WEBP até 2 MB.</span>
            </div>
          </div>
          <div className="clinic-form-grid">
            <TextField label="Nome da clínica" value={form.nome} onValueChange={(nome) => set({ nome: nome.slice(0, MAX_CLINIC_NAME_LENGTH) })} maxLength={MAX_CLINIC_NAME_LENGTH} required />
            <div>
              <TextField label="Identificador (slug)" value={form.slug} aria-describedby="clinic-slug-hint" onValueChange={(slug) => set({ slug: slug.slice(0, MAX_CLINIC_SLUG_LENGTH) })} maxLength={MAX_CLINIC_SLUG_LENGTH} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" required />
              <small id="clinic-slug-hint" className="clinic-form-hint">Identifica a clínica no login. Use letras minúsculas, números e hífens (ex.: clinica-centro).</small>
            </div>
            <CnpjField value={form.cnpj} onValueChange={(cnpj) => set({ cnpj })} />
          </div>
        </fieldset>

        <fieldset className="clinic-form-section">
          <legend>Plano e assinatura</legend>
          {isSuperAdmin ? <>
            <div className="clinic-form-grid">
              <label>Plano<select value={form.plano} onChange={(event) => setForm((current) => ({ ...current, plano: event.target.value, trialAte: event.target.value === 'Trial' ? current.trialAte : '', assinaturaStatus: event.target.value === 'Trial' ? 'Trial' : current.assinaturaStatus === 'Trial' ? 'Ativa' : current.assinaturaStatus }))}><option value="Trial">Trial</option><option value="Parcial">Parcial</option><option value="Completa">Completa</option></select></label>
              <label>Status da assinatura<select value={form.assinaturaStatus} onChange={(event) => set({ assinaturaStatus: event.target.value })}><option>Trial</option><option>Ativa</option><option>Suspensa</option><option>Cancelada</option></select></label>
              <TextField label="Limite de usuários" type="number" min={form.criarEquipeInicial ? 2 : 1} max={MAX_USER_LIMIT} value={form.limiteUsuarios} onValueChange={(limiteUsuarios) => set({ limiteUsuarios })} />
              {form.plano === 'Trial'
                ? <TextField label="Trial até" type="date" value={form.trialAte} onValueChange={(trialAte) => set({ trialAte })} />
                : <TextField label="Assinatura válida até" type="date" value={form.assinaturaValidaAte} onValueChange={(assinaturaValidaAte) => set({ assinaturaValidaAte })} />}
            </div>
            {form.plano === 'Parcial' && <fieldset className="clinic-modules-fieldset"><legend>Módulos contratados</legend><div className="clinic-module-options">{CLINIC_MODULE_OPTIONS.map((module) => <label key={module.value}><input type="checkbox" checked={form.modulosLiberados.includes(module.value)} onChange={(event) => setForm((current) => ({ ...current, modulosLiberados: event.target.checked ? [...current.modulosLiberados, module.value] : current.modulosLiberados.filter((value) => value !== module.value) }))} />{module.label}</label>)}</div></fieldset>}
          </> : <>
            <dl className="clinic-plan-readonly">
              <div><dt>Plano</dt><dd>{form.plano}</dd></div>
              <div><dt>Status da assinatura</dt><dd>{form.assinaturaStatus}</dd></div>
              <div><dt>Limite de usuários</dt><dd>{form.limiteUsuarios || 'Sem limite definido'}</dd></div>
              <div><dt>{form.plano === 'Trial' ? 'Trial até' : 'Assinatura válida até'}</dt><dd>{formatDay(form.plano === 'Trial' ? form.trialAte : form.assinaturaValidaAte) || '-'}</dd></div>
              <div className="clinic-plan-modules"><dt>Módulos</dt><dd>{modulesLabel}</dd></div>
            </dl>
            <small className="clinic-form-hint">Definidos pela administração da plataforma; para mudar, fale com o suporte.</small>
          </>}
        </fieldset>

        {isSuperAdmin && editing && <fieldset className="clinic-form-section">
          <legend>Situação</legend>
          <div className="clinic-switch">
            <label className="toggle-row clinic-switch-input"><input type="checkbox" checked={form.ativa} aria-describedby="clinic-active-hint" onChange={(event) => set({ ativa: event.target.checked })} />Clínica ativa</label>
            <small id="clinic-active-hint">Em uma clínica inativa, nenhum usuário consegue entrar. Os dados são preservados.</small>
          </div>
        </fieldset>}

        {!editing && <fieldset className="clinic-form-section clinic-admin-fields"><legend>Administrador inicial</legend><div className="clinic-form-grid"><TextField label="Nome" value={form.administradorNome} onValueChange={(administradorNome) => set({ administradorNome: administradorNome.slice(0, MAX_NAME_LENGTH) })} maxLength={MAX_NAME_LENGTH} required /><TextField label="Email" type="email" value={form.administradorEmail} onValueChange={(administradorEmail) => set({ administradorEmail: administradorEmail.slice(0, MAX_EMAIL_LENGTH) })} maxLength={MAX_EMAIL_LENGTH} required /><PasswordInput id="clinic-administrator-password" errorId={passwordError ? 'clinic-password-api-error' : undefined} label="Senha inicial" value={form.administradorSenha} onChange={(administradorSenha) => set({ administradorSenha: administradorSenha.slice(0, MAX_ADMIN_PASSWORD_LENGTH) })} autoComplete="new-password" minLength={8} maxLength={MAX_ADMIN_PASSWORD_LENGTH} required /><TextField label="Telefone" type="tel" inputMode="tel" autoComplete="tel" value={form.administradorTelefone} onValueChange={(administradorTelefone) => set({ administradorTelefone: formatPhoneInput(administradorTelefone) })} maxLength={MAX_BRAZIL_MOBILE_MASK_LENGTH} placeholder="+55 (DDD) 99999-9999" /></div></fieldset>}
        {editing && <fieldset className="clinic-form-section clinic-admin-fields"><legend>Administrador principal</legend><div className="clinic-form-grid"><PasswordInput id="clinic-administrator-new-password" errorId={passwordError && form.administradorNovaSenha ? 'clinic-password-api-error' : undefined} label="Definir nova senha" value={form.administradorNovaSenha} onChange={(administradorNovaSenha) => set({ administradorNovaSenha: administradorNovaSenha.slice(0, MAX_ADMIN_PASSWORD_LENGTH) })} autoComplete="new-password" minLength={8} maxLength={MAX_ADMIN_PASSWORD_LENGTH} /></div><small className="clinic-form-hint">A senha atual não pode ser visualizada. Deixe em branco para mantê-la; ao redefinir, o administrador deverá trocá-la no próximo acesso.</small></fieldset>}

        <ClinicFormTeamFields editing={Boolean(editing)} form={form} setForm={setForm} passwordError={passwordError}
          existingTeams={editing ? <ClinicTeamsPanel key={editing.id} session={session} clinicId={editing.id} clinicName={editing.nome} embedded /> : undefined} />

        <div className="clinic-form-actions" data-tour="clinics-save" role="group" aria-label="Ações da clínica">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" disabled={saving}><Save size={18} />{saving ? 'Salvando...' : 'Salvar clínica'}</Button>
        </div>
      </form>
    </DataPanel>
  );
}
