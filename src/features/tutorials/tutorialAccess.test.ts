import { describe, expect, it } from 'vitest';
import { getAllowedTutorialIds } from './tutorialAccess';
import { TUTORIALS } from './tutorialRegistry';

const all = {
  canAccessAgenda: true, canAccessBilling: true, canAccessClinics: true, canAccessDashboard: true, canAccessPatients: true, canAccessReports: true,
  canAccessUsers: true, canEditPatients: true, canImportPatients: true, canManageAgreedValues: true, canManageClinicRules: true,
  canReconcileBilling: true, canViewAgreedValues: true, canAccessMedicalGroups: true, canAccessPatientAudit: true,
  canManageOwnAccount: true, canEditOwnUser: true, isAdmin: true, isSuperAdmin: true,
};

describe('tutoriais por perfil', () => {
  it('libera todos os tutoriais de tela para quem tem todos os acessos', () => {
    expect(new Set(getAllowedTutorialIds(all))).toEqual(new Set(Object.keys(TUTORIALS).filter((id) => id !== 'login-clinic')));
  });

  it.each([
    ['canImportPatients', ['patient-import']],
    ['canEditPatients', ['repeat-surgery', 'glosa-appeal']],
    ['canReconcileBilling', ['insurer-reconciliation']],
    ['canManageClinicRules', ['clinic-rules']],
    ['canAccessDashboard', ['dashboard-overview']],
    ['canAccessMedicalGroups', ['medical-groups']],
    ['canAccessPatientAudit', ['patient-audit']],
    ['canManageOwnAccount', ['my-account']],
    ['canEditOwnUser', ['my-profile']],
    ['isAdmin', ['settings-audit', 'monitoring', 'security-events', 'send-log']],
    ['isSuperAdmin', ['active-sessions', 'system-usage']],
  ] as const)('sem %s, esconde só os tutoriais que dependem dele', (flag, hidden) => {
    const allowed = getAllowedTutorialIds({ ...all, [flag]: false });
    expect(getAllowedTutorialIds(all).filter((id) => !allowed.includes(id))).toEqual(expect.arrayContaining([...hidden]));
    expect(allowed).toHaveLength(getAllowedTutorialIds(all).length - hidden.length);
  });

  it('a ajuda e os atalhos valem para todos os perfis', () => {
    const none = Object.fromEntries(Object.keys(all).map((key) => [key, false])) as unknown as typeof all;
    expect(getAllowedTutorialIds(none)).toEqual(['everyday-tools']);
  });
});
