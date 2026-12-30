import { registerCalculatorCases } from './calculator-cases';
import { registerPerformanceRefetchCases } from './performance-refetch-cases';
import { registerAgendaEmailCases } from './agenda-email-cases';
import { registerSurgeryTypeCases } from './surgery-type-cases';
import { registerTenantIsolationCases } from './tenant-isolation-cases';
import { registerResponsiveSmokeCases } from './responsive-smoke-cases';
import { registerMobileOverflowCases } from './mobile-overflow-cases';
import { registerScreenOverflowCases } from './screen-overflow-cases';
import { registerAccessibilityAuditCases } from './accessibility-audit-cases';
import { registerResponsiveA11yRefinementCases } from './responsive-a11y-refinement-cases';
import { registerReportChecklistCases } from './report-checklist-cases';
import { registerAuthRateLimitCases } from './auth-rate-limit-cases';
import { registerMfaLoginCases } from './mfa-login-cases';
import { registerBillingHistoryDeleteCases } from './billing-history-delete-cases';
import { enforceProductionCsp, expectNoCspViolations } from './csp-guard';
import { registerPasswordPolicyCases } from './password-policy-cases';
import { registerSecurityObservationCases } from './security-observation-cases';
import { registerActiveSessionsCases } from './active-sessions-cases';
import { registerAppealLetterCases } from './appeal-letter-cases';
import { registerGlosaDeadlineCases } from './glosa-deadline-cases';
import { registerSurgeryReadinessCases } from './surgery-readiness-cases';
import { registerRepeatSurgeryCases } from './repeat-surgery-cases';
import { registerSurgeryDeclineCases } from './surgery-decline-cases';
import { registerReceivablesCases } from './receivables-cases';
import { registerAgreedValueCases } from './agreed-value-cases';
import { registerDoctorStatementCases } from './doctor-statement-cases';
import { registerReconciliationCases } from './reconciliation-cases';
import { registerPatientImportCases } from './patient-import-cases';
import { registerInsurerIndicatorsCases } from './insurer-indicators-cases';
import { registerSensitiveIdentityCases } from './sensitive-identity-cases';
import { registerAgendaAllDayCases } from './agenda-all-day-cases';
import { registerAgendaViewCases } from './agenda-view-cases';
import { registerAgendaRecipientCases } from './agenda-recipient-cases';
import { registerAgendaMonthCases } from './agenda-month-cases';
import { registerAgendaResponsiveCases } from './agenda-responsive-cases';
import { registerAgendaCalendarExportCases } from './agenda-calendar-export-cases';
import { registerAgendaWhatsappCases } from './agenda-whatsapp-cases';
import { registerSettingsLayoutCases } from './settings-layout-cases';
import { registerLoginRecoveryLayoutCases } from './login-recovery-layout-cases';
import { registerSupportLayoutCases } from './support-layout-cases';
import { registerPatientFormTests } from './patient-form-cases';
import { registerPatientListTests } from './patient-list-cases';
import { registerFormRouteCases } from './form-route-cases';
import { registerCoreNavigationCases } from './core-navigation-cases';
import { registerCoreWorkflowCases } from './core-workflow-cases';
import { registerPrivacyCases } from './privacy-cases';
import { registerTutorialCases } from './tutorial-cases';
import { registerLoginBootstrapCases } from './login-bootstrap-cases';
import { registerDashboardWarmupCases } from './dashboard-warmup-cases';
import { registerHomologationPreparationCases } from './homologation-preparation-cases';
import { expect, test } from '@playwright/test';
import { session, superAdminSession, patientSession, paciente } from './fixtures/session-data';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';

registerPerformanceRefetchCases({ setup: mockApi, login: loginViaUi });

test.beforeEach(async ({ page, baseURL }, testInfo) => {
  await enforceProductionCsp(page, baseURL);
  page.on('pageerror', (error) => {
    console.error(`[browser pageerror] ${error.stack ?? error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(`[browser console] ${message.text()}`);
  });
  if (!testInfo.title.startsWith('privacidade:')) {
    await page.addInitScript(() => {
      localStorage.setItem('hemodinks.privacy-consent', JSON.stringify({
        necessary: true,
        version: '1.3',
        updatedAt: '2026-09-03T12:00:00.000Z',
        preferences: true,
        analytics: false,
      }));
    });
  }
});

// #310: build de produção com a CSP real (playwright.csp.config.ts) não pode ter violação.
test.afterEach(async ({ page }, testInfo) => expectNoCspViolations(page, testInfo));

test.beforeEach(async ({ context }, testInfo) => {
  if (!testInfo.project.name.startsWith('responsive-')) return;
  // Fail closed if a local environment points a mock-only test at a real service.
  await context.route('**/*', async route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === 'http://127.0.0.1:5175' || origin === 'http://localhost:5000') return route.fallback();
    await route.abort('blockedbyclient');
    expect(origin, 'A matriz responsiva permite somente serviços locais simulados').toBe('http://localhost:5000');
  });
});

registerAuthRateLimitCases({ setup: mockApi, login: loginViaUi, session });
registerMfaLoginCases({ setup: mockApi, login: loginViaUi });
registerBillingHistoryDeleteCases({ setup: page => mockApi(page, superAdminSession, { billingAmount: 'R$ 125,45' }),
  login: (page, path) => loginViaUi(page, path, superAdminSession) });
registerTenantIsolationCases({ mockApi: page => mockApi(page, superAdminSession),
  login: (page, path) => loginViaUi(page, path, superAdminSession), user: superAdminSession.user, patient: paciente });
registerPasswordPolicyCases({ setup: mockApi, login: loginViaUi, session });
registerSecurityObservationCases({ setup: mockApi, login: loginViaUi, session });
registerSettingsLayoutCases({ setup: mockApi, login: loginViaUi });
registerLoginRecoveryLayoutCases({ setup: mockApi });
registerSupportLayoutCases({ setup: mockApi, login: loginViaUi });
registerActiveSessionsCases({ setup: mockApi, login: loginViaUi, session });
registerAppealLetterCases({ setup: mockApi, login: loginViaUi, session, paciente });
registerGlosaDeadlineCases({ setup: mockApi, login: loginViaUi, session, paciente });
registerSurgeryReadinessCases({ setup: mockApi, login: loginViaUi, session, paciente });
registerRepeatSurgeryCases({ setup: mockApi, login: loginViaUi, session, paciente });
registerSurgeryDeclineCases({ setup: mockApi, login: loginViaUi, session, paciente });
registerReceivablesCases({ setup: mockApi, login: loginViaUi, session });
registerAgreedValueCases({ setup: mockApi, login: loginViaUi, session, paciente });
registerDoctorStatementCases({ setup: mockApi, login: loginViaUi, session, paciente });
registerReconciliationCases({ setup: mockApi, login: loginViaUi, session });
registerPatientImportCases({ setup: mockApi, login: loginViaUi, session, doctorSession: { ...session, user: { ...session.user, perfilId: 2 } } });
registerInsurerIndicatorsCases({ setup: mockApi, login: loginViaUi, session });
registerSensitiveIdentityCases({ setup: mockApi, login: loginViaUi, session });
registerPatientFormTests({ setup: mockApi, login: loginViaUi });
registerSurgeryTypeCases({ mockApi, loginViaUi });
registerCalculatorCases({ mockApi, loginViaUi });
registerPatientListTests({ setup: mockApi, login: loginViaUi });
registerFormRouteCases({ setup: mockApi, login: loginViaUi });
registerResponsiveSmokeCases({ setup: mockApi, login: loginViaUi });
registerMobileOverflowCases({ setup: mockApi, login: loginViaUi, session });
registerScreenOverflowCases();
registerAccessibilityAuditCases({ setup: mockApi, login: loginViaUi });
registerResponsiveA11yRefinementCases({ setup: mockApi, login: loginViaUi, nonAdminSession: patientSession });

const checklistMedicalSession = { ...session, user: { ...session.user, id: 1, nome: 'Ana Hemodinks', perfilId: 2, perfilNome: 'Medicos' } };
registerReportChecklistCases({ mockApi, loginViaUi, patient: paciente,
  mockMedical: page => mockApi(page, checklistMedicalSession),
  loginMedical: (page, path) => loginViaUi(page, path, checklistMedicalSession),
});

registerCoreNavigationCases();
registerCoreWorkflowCases();
registerPrivacyCases();
registerTutorialCases();
registerLoginBootstrapCases();
registerDashboardWarmupCases();

registerAgendaResponsiveCases({ mockApi, loginViaUi });
registerAgendaCalendarExportCases({ mockApi, loginViaUi });
registerAgendaWhatsappCases({ mockApi, loginViaUi });

registerAgendaMonthCases({ mockApi, loginViaUi });

registerAgendaRecipientCases({ mockApi, loginViaUi });

registerAgendaEmailCases({ mockApi, loginViaUi });

registerAgendaViewCases({ mockApi, loginViaUi });

registerAgendaAllDayCases({ mockApi, loginViaUi });

registerHomologationPreparationCases();
