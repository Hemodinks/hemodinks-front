import type { AuthSession } from "../types";
import { isAnonymousTeamSession } from '../features/auth/teamSession';
import { LICENSE_FEATURES, hasSessionFeature } from "../shared/utils/license";
import {
  CONTROLLER_PROFILE_ID,
  ADMIN_PROFILE_ID,
  MEDICAL_PROFILE_ID,
  PATIENT_PROFILE_ID,
  SUPER_ADMIN_PROFILE_ID,
  TEAM_PROFILE_ID,
} from "../shared/utils/formatters";

export const MEDICAL_ALLOWED_ENTRY_PATHS = new Set([
  "/agenda",
  "/faturamento-medico",
  "/historico-faturamento",
  "/relatorios",
  "/tutoriais-interativos",
  "/meu-cadastro",
  "/pacientes",
]);

const CLINIC_MODULES = {
  users: "usuarios",
  patients: "pacientes",
  billing: "faturamento",
  medicalGroups: "grupos-medicos",
  agenda: "agenda",
} as const;

export function getAppAccess(session: AuthSession | null) {
  const currentPerfilId = session?.user.perfilId ?? 0;
  const isSuperAdmin = currentPerfilId === SUPER_ADMIN_PROFILE_ID;
  const isAdmin = currentPerfilId === ADMIN_PROFILE_ID || isSuperAdmin;
  const isMedical = currentPerfilId === MEDICAL_PROFILE_ID;
  const isController = currentPerfilId === CONTROLLER_PROFILE_ID;
  const isTeam = currentPerfilId === TEAM_PROFILE_ID;
  const anonymousTeam = isAnonymousTeamSession(session);
  const isPatient = currentPerfilId === PATIENT_PROFILE_ID;
  const contractedModules = session?.user.modulosLiberados;
  const hasClinicModule = (module: string) =>
    isSuperAdmin || contractedModules == null || contractedModules.includes(module);
  const canAccessDashboard =
    hasSessionFeature(session?.user, LICENSE_FEATURES.dashboardVisualizar) ||
    isMedical;
  const canAccessPatients =
    (hasSessionFeature(session?.user, LICENSE_FEATURES.pacientesVisualizar) ||
      isMedical) &&
    hasClinicModule(CLINIC_MODULES.patients);
  // Auditoria de pacientes: só Administrador/SuperAdministrador (a API também exige).
  const canAccessPatientAudit = isAdmin && canAccessPatients;
  const canManagePatients =
    !anonymousTeam &&
    (hasSessionFeature(session?.user, LICENSE_FEATURES.pacientesGerenciar) ||
      isMedical) &&
    hasClinicModule(CLINIC_MODULES.patients);
  const canConsultCbhpm =
    (hasSessionFeature(session?.user, LICENSE_FEATURES.cbhpmConsultar) ||
      isMedical) &&
    hasClinicModule(CLINIC_MODULES.patients);
  const canAccessAgenda = hasClinicModule(CLINIC_MODULES.agenda);
  const canAccessUsers =
    (isAdmin || isTeam) && hasClinicModule(CLINIC_MODULES.users);
  const canEditOwnUser = isMedical || isPatient;
  const canAccessBilling =
    (isAdmin || isMedical || isController || isTeam) &&
    hasClinicModule(CLINIC_MODULES.billing);
  const canAccessReports = canAccessBilling;
  const canAccessTutorials = Boolean(session);
  const canAccessMedicalGroups =
    (isAdmin || isController) &&
    hasClinicModule(CLINIC_MODULES.medicalGroups);
  // Opções → Configurações (aparência, Painel inicial e a própria conta): todos os perfis, exceto Paciente.
  // As abas administrativas (monitoramento, segurança, sessões, auditoria) seguem só para Administrador/SuperAdmin.
  const canAccessSettings = Boolean(session) && !isPatient;

  return {
    currentPerfilId,
    isAdmin,
    isSuperAdmin,
    isMedical,
    isController,
    isTeam,
    isPatient,
    canAccessDashboard,
    canAccessPatients,
    canAccessPatientAudit,
    canManagePatients,
    canConsultCbhpm,
    canAccessAgenda,
    canAccessUsers,
    canEditOwnUser,
    canAccessBilling,
    canAccessReports,
    canAccessTutorials,
    canAccessMedicalGroups,
    canAccessSettings,
    canCreatePatients: canManagePatients,
    // #544: importar planilha é só da administração da clínica (a API também exige).
    canImportPatients: (isAdmin || isController) && hasClinicModule(CLINIC_MODULES.patients),
    canCreateUsers: canAccessUsers && isAdmin,
    canEditPatients: canManagePatients,
    canDeletePatients: isAdmin && hasClinicModule(CLINIC_MODULES.patients),
    canManagePatientObservacoes: canManagePatients,
    patientReadOnly: isPatient || anonymousTeam,
    // #417: mensagem no WhatsApp para o paciente (a API exclui o perfil Paciente).
    canSendPatientWhatsapp: canAccessPatients && !isPatient,
    canUseDashboardRoute: canAccessDashboard,
    canUsePatientsRoute: canAccessPatients,
    canUsePatientAuditRoute: canAccessPatientAudit,
    canUseUsersRoute: canAccessUsers,
    canUseProfileRoute: canEditOwnUser,
    canUseBillingRoute: canAccessBilling,
    canUseBillingHistoryRoute: canAccessBilling,
    canUseReportsRoute: canAccessReports,
    canUseTutorialsRoute: canAccessTutorials,
    canUseMedicalGroupsRoute: canAccessMedicalGroups,
    canUseAgendaRoute: canAccessAgenda,
    canUseSettingsRoute: canAccessSettings,
    canAccessClinics: isAdmin,
    canUseClinicsRoute: isAdmin,
  };
}

export type AppAccess = ReturnType<typeof getAppAccess>;
