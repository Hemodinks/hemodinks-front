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
    ...(access.canAccessAgenda ? ['agenda-notifications'] as const : []),
  ];
}
