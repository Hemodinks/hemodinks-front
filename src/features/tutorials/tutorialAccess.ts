import type { TutorialId } from './tutorialRegistry';

type TutorialAccess = {
  canAccessAgenda: boolean;
  canAccessBilling: boolean;
  canAccessClinics: boolean;
  canAccessDashboard: boolean;
  canAccessPatients: boolean;
  canAccessReports: boolean;
  canAccessUsers: boolean;
  canEditPatients: boolean;
  canImportPatients: boolean;
  canManageAgreedValues: boolean;
  canManageClinicRules: boolean;
  canReconcileBilling: boolean;
  canViewAgreedValues: boolean;
  canAccessMedicalGroups: boolean;
  canAccessPatientAudit: boolean;
  // Opções → Configurações (todos, menos Paciente); a segurança da conta não existe no acesso coletivo da equipe.
  canManageOwnAccount: boolean;
  canEditOwnUser: boolean;
  // Abas administrativas de Opções (Administrador e SuperAdmin) e as só de SuperAdmin.
  isAdmin: boolean;
  isSuperAdmin: boolean;
};

export function getAllowedTutorialIds(access: TutorialAccess): TutorialId[] {
  return [
    ...(access.canAccessDashboard && access.canAccessBilling ? ['dashboard-overview'] as const : []),
    ...(access.canAccessClinics ? ['clinic-registration', 'team-identification', 'clinic-switch'] as const : []),
    ...(access.canAccessPatients ? ['patient-registration', 'surgery-registration', 'full-text-search'] as const : []),
    ...(access.canImportPatients ? ['patient-import'] as const : []),
    ...(access.canEditPatients ? ['repeat-surgery', 'glosa-appeal'] as const : []),
    ...(access.canAccessBilling ? ['billing-management', 'receivables', 'doctor-statement'] as const : []),
    ...(access.canReconcileBilling ? ['insurer-reconciliation'] as const : []),
    ...(access.canViewAgreedValues ? ['agreed-values'] as const : []),
    ...(access.canManageAgreedValues ? ['insurer-rules'] as const : []),
    ...(access.canManageClinicRules ? ['clinic-rules'] as const : []),
    ...(access.canAccessReports ? ['reports-analytics', 'report-export'] as const : []),
    ...(access.canAccessUsers ? ['user-access'] as const : []),
    ...(access.canAccessAgenda ? ['agenda-notifications', 'agenda-calendar'] as const : []),
    ...(access.canAccessPatients ? ['patient-export'] as const : []),
    ...(access.canAccessPatientAudit ? ['patient-audit'] as const : []),
    ...(access.canAccessMedicalGroups ? ['medical-groups'] as const : []),
    ...(access.canManageOwnAccount ? ['my-account'] as const : []),
    ...(access.canEditOwnUser ? ['my-profile'] as const : []),
    ...(access.isAdmin ? ['settings-audit', 'monitoring', 'security-events', 'send-log'] as const : []),
    ...(access.isSuperAdmin ? ['active-sessions', 'system-usage'] as const : []),
    'everyday-tools',
  ];
}
