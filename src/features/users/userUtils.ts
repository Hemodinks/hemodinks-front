import type { UserFormData, UserPayload } from '../../types';
import {
  DEFAULT_PROFILE_ID,
  formatCpfInput,
  formatPhoneInput,
  isAssignableUserProfileId,
  isMedicalProfileId,
  isValidBirthDate,
  isValidBrazilMobilePhone,
  isValidEmail,
  MAX_CRM_LENGTH,
  MAX_NAME_LENGTH,
  normalizePhoneForPayload,
  parseDisplayDate,
  TEAM_PROFILE_ID,
  SUPER_ADMIN_PROFILE_ID,
  toDisplayDate,
} from '../../shared/utils/formatters';

export const emptyUserForm: UserFormData = {
  nome: '',
  email: '',
  telefone: '+55 ',
  cpf: '',
  crm: '',
  crmUf: '',
  fotoPerfil: null,
  dataNascimento: '',
  ativo: true,
  perfilId: DEFAULT_PROFILE_ID,
};

function toApiDate(value: string) {
  const { day, month, year } = parseDisplayDate(value);
  return `${year}-${month}-${day}`;
}

export function getUserFormData(data: {
  nome: string;
  email: string;
  telefone: string;
  cpf?: string | null;
  crm?: string | null;
  crmUf?: string | null;
  fotoPerfil?: string | null;
  dataNascimento?: string | null;
  ativo: boolean;
  perfilId: number;
}): UserFormData {
  return {
    nome: data.nome,
    email: data.email,
    telefone: formatPhoneInput(data.telefone),
    cpf: formatCpfInput(data.cpf || ''),
    crm: data.crm || '',
    crmUf: data.crmUf || '',
    fotoPerfil: data.fotoPerfil ?? null,
    dataNascimento: toDisplayDate(data.dataNascimento),
    ativo: data.ativo,
    perfilId: data.perfilId || DEFAULT_PROFILE_ID,
  };
}

export function validateUserForm(data: UserFormData, allowTeamProfile = false, allowSuperAdminProfile = false) {
  const birthDate = data.dataNascimento.trim();

  if (!data.nome.trim()) {
    return 'Informe o nome completo.';
  }

  if (data.nome.trim().length > MAX_NAME_LENGTH) {
    return `O nome deve ter no maximo ${MAX_NAME_LENGTH} caracteres.`;
  }

  // E-mail e telefone são opcionais; quando informados, precisam ser válidos.
  if (data.email.trim() && !isValidEmail(data.email)) {
    return 'Informe um email valido.';
  }

  const hasPhone = data.telefone.replace(/\D/g, '').replace(/^55/, '').length > 0;
  if (hasPhone && !isValidBrazilMobilePhone(data.telefone)) {
    return 'Informe um celular valido com DDD e 9 digitos.';
  }

  if (birthDate && !isValidBirthDate(birthDate)) {
    return 'Informe a data de nascimento no formato dd/mm/yyyy.';
  }

  if (!isAssignableUserProfileId(data.perfilId)
    && !(allowTeamProfile && data.perfilId === TEAM_PROFILE_ID)
    && !(allowSuperAdminProfile && data.perfilId === SUPER_ADMIN_PROFILE_ID)) {
    return 'Selecione um perfil valido.';
  }

  if (isMedicalProfileId(data.perfilId)) {
    if (!data.crm.trim()) {
      return 'Informe o CRM do médico.';
    }

    if (data.crm.trim().length > MAX_CRM_LENGTH) {
      return `O CRM deve ter no maximo ${MAX_CRM_LENGTH} caracteres.`;
    }

    if (!data.crmUf) {
      return 'Selecione a UF do CRM.';
    }
  }

  return '';
}

export function toUserPayload(data: UserFormData): UserPayload {
  const birthDate = data.dataNascimento.trim();

  return {
    nome: data.nome.trim(),
    email: data.email.trim(),
    telefone: data.telefone.replace(/\D/g, '').replace(/^55/, '').length > 0
      ? normalizePhoneForPayload(data.telefone)
      : '',
    cpf: null,
    crm: isMedicalProfileId(data.perfilId) ? data.crm.trim() : '',
    crmUf: isMedicalProfileId(data.perfilId) ? data.crmUf.trim().toUpperCase() : '',
    fotoPerfil: data.fotoPerfil || null,
    dataNascimento: birthDate ? toApiDate(birthDate) : null,
    ativo: data.ativo,
    perfilId: data.perfilId,
  };
}

// Cadastro de SuperAdministrador só pode ser alterado, inativado ou excluído por outro SuperAdministrador;
// perfis inferiores apenas consultam. Só UX: a API recusa com 403 (UpdateUser/DeleteUser/senha temporária).
export const SUPER_ADMIN_READ_ONLY_MESSAGE = 'Somente um SuperAdministrador pode alterar este cadastro.';

export function isReadOnlySuperAdmin(targetPerfilId: number | null | undefined, viewerIsSuperAdmin: boolean) {
  return !viewerIsSuperAdmin && targetPerfilId === SUPER_ADMIN_PROFILE_ID;
}

// Resumo do que cada perfil acessa, exibido no cadastro para evitar dar acesso a mais por engano.
// Fonte: "Regras principais" do README da hemodinks-api; a autorização real continua no backend.
export const PROFILE_DESCRIPTIONS: Partial<Record<number, string>> = {
  1: 'Gerencia usuários, pacientes, agenda, grupos médicos e configurações da clínica, inclusive exclusões.',
  2: 'Acessa o próprio cadastro e, no seu escopo, os pacientes vinculados, o faturamento e a agenda.',
  4: 'Acessa pacientes, faturamento, financeiro, grupos médicos e a própria agenda; não exclui pacientes.',
  5: 'Administra a plataforma: cria, desativa e alterna entre clínicas.',
  6: 'Identidade coletiva da equipe, com identificação individual do operador; acessa só os dados da equipe configurada.',
};
