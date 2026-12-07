import { APP_MODULES } from '../shared/navigation/appModules';
import type { CommandPaletteModule } from './CommandPalette';

type Access = {
  canAccessDashboard: boolean; canAccessPatients: boolean; canAccessPatientAudit: boolean; canAccessUsers: boolean; canEditOwnUser: boolean;
  canAccessBilling: boolean; canAccessMedicalGroups: boolean; canAccessAgenda: boolean; canAccessClinics: boolean; canAccessSettings: boolean;
};
type Actions = {
  onOpenDashboard: () => void; onOpenPatientsList: () => void; onOpenPatientAudit: () => void; onOpenBilling: () => void; onOpenReports: () => void;
  onOpenBillingHistory: () => void; onOpenMedicalGroups: () => void; onOpenAgenda: () => void; onOpenUsersList: () => void; onOpenMyProfile: () => void;
  onOpenClinics: () => void; onOpenSettings: () => void; onOpenTutorials: () => void;
};

// Mesmos itens e condições do menu lateral (Sidebar), na mesma ordem: a busca rápida nunca mostra módulo que o perfil não vê.
export function buildCommandPaletteModules(access: Access, actions: Actions): CommandPaletteModule[] {
  const item = (id: keyof typeof APP_MODULES, onOpen: () => void, label: string = APP_MODULES[id].navLabel): CommandPaletteModule =>
    ({ id, label, icon: APP_MODULES[id].icon, onOpen });
  return [
    access.canAccessDashboard && item('dashboard', actions.onOpenDashboard),
    access.canAccessPatients && item('patients', actions.onOpenPatientsList),
    access.canAccessPatients && access.canAccessPatientAudit && item('patientAudit', actions.onOpenPatientAudit),
    access.canAccessBilling && item('billing', actions.onOpenBilling),
    access.canAccessBilling && item('reports', actions.onOpenReports),
    access.canAccessBilling && item('billingHistory', actions.onOpenBillingHistory, 'Histórico do faturamento'),
    access.canAccessMedicalGroups && item('medicalGroups', actions.onOpenMedicalGroups),
    access.canAccessAgenda && item('agenda', actions.onOpenAgenda),
    access.canAccessUsers && item('users', actions.onOpenUsersList),
    access.canEditOwnUser && item('profile', actions.onOpenMyProfile),
    access.canAccessClinics && item('clinics', actions.onOpenClinics),
    access.canAccessSettings && item('settings', actions.onOpenSettings),
    item('tutorials', actions.onOpenTutorials),
  ].filter((module): module is CommandPaletteModule => module !== false);
}
