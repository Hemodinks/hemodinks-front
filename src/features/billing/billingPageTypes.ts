import type { AuthSession, Convenio, MedicalUserOption } from '../../types';

export type BillingPageProps = {
  session: AuthSession;
  medicalUsers: MedicalUserOption[];
  convenios: Convenio[];
  isAdmin: boolean;
  isMedical: boolean;
  /** #518: importar demonstrativo do convênio (Administrador, SuperAdministrador e Controle). */
  canReconcile?: boolean;
};
