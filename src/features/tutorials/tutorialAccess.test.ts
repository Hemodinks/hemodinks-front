import { describe, expect, it } from 'vitest';
import { getAllowedTutorialIds } from './tutorialAccess';
import { TUTORIALS } from './tutorialRegistry';

const all = {
  canAccessAgenda: true, canAccessBilling: true, canAccessClinics: true, canAccessDashboard: true, canAccessPatients: true, canAccessReports: true,
  canAccessUsers: true, canEditPatients: true, canImportPatients: true, canManageAgreedValues: true, canManageClinicRules: true,
  canReconcileBilling: true, canViewAgreedValues: true,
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
  ] as const)('sem %s, esconde só os tutoriais que dependem dele', (flag, hidden) => {
    const allowed = getAllowedTutorialIds({ ...all, [flag]: false });
    expect(getAllowedTutorialIds(all).filter((id) => !allowed.includes(id))).toEqual(expect.arrayContaining([...hidden]));
    expect(allowed).toHaveLength(getAllowedTutorialIds(all).length - hidden.length);
  });
});
