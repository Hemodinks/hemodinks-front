import { type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { CalendarPlus, CalendarX2, ChevronDown, ClipboardList, FileDown, History, MessageCircle, Plus, Repeat2, Save, X } from 'lucide-react';
import { PopoverMenu } from '../../shared/components/PopoverMenu';
import type { Convenio, Hospital, MedicalUserOption, OpmeFornecedor, Paciente, PacienteFormData } from '../../types';
import { AlertMessage, Button, FormPanel, IconButton, ToastMessage } from '../../shared/components/ui';
import { isConsolidationClearForbiddenMessage } from '../../shared/utils/consolidationDate';
import { findMedicalUserByName, formatPersonName } from '../../shared/utils/formatters';
import { focusFirstInvalidFormField } from '../../shared/utils/focusInvalidFormField';
import { getCalculatedGlosaValue } from './patientUtils';
import { usePatientFormExport } from './usePatientFormExport';
import { PatientIdentificationSection } from './form/PatientIdentificationSection';
import { PatientClinicalSection, type MedicalTeamField } from './form/PatientClinicalSection';
import { PatientProceduresSection } from './form/PatientProceduresSection';
import { PatientFinancialSection } from './form/PatientFinancialSection';
import { PatientAdditionalInfoSection } from './form/PatientAdditionalInfoSection';
import { PatientFormSection } from './form/PatientFormSection';
import { PatientAuditSection } from './form/PatientAuditSection';
import { PatientFilesSection } from './form/PatientFilesSection';
import { PatientFormError } from './form/PatientFormError';
import { PatientFormSectionNav } from './form/PatientFormSectionNav';
import { PATIENT_FORM_SECTIONS } from './form/patientFormSections';
import { clearPatientFormErrorField, focusPatientFormErrorField, getPatientFormErrorTarget } from './form/patientFormErrorTarget';
import { AppealLetterDialog } from './appeal/AppealLetterDialog';
import { PatientWhatsappDialog } from './whatsapp/PatientWhatsappDialog';

type PatientFormProps = {
  canEditPatients: boolean;
  editingPacienteId: number | null;
  editingPaciente: Paciente | null;
  patientReadOnly: boolean;
  pacienteFormData: PacienteFormData;
  pacienteFormError: string;
  pacienteFormLoading: boolean;
  pendingPatientFiles: File[];
  patientFileInputKey: number;
  sessionToken: string;
  hospitais: Hospital[];
  hospitaisError: string;
  medicalUsers: MedicalUserOption[];
  convenios: Convenio[];
  conveniosError: string;
  opmeFornecedores: OpmeFornecedor[];
  opmeFornecedoresError: string;
  isMedical: boolean;
  companyName: string;
  setPacienteFormData: Dispatch<SetStateAction<PacienteFormData>>;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onOpenCbhpmModal: () => void;
  onRemovePacienteProcedimento: (index: number) => void;
  onPacienteFilesChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemovePendingPatientFile: (index: number) => void;
  onDeletePacienteArquivo: (paciente: Paciente, arquivoId: number) => void | Promise<void>;
  onOpenPacienteObservacoes?: () => void;
  canViewAudit?: boolean;
  /** #461: abre a agenda com um novo evento já vinculado a este paciente (só para quem acessa a Agenda). */
  onScheduleInAgenda?: () => void;
  /** #417: mensagem pronta no WhatsApp (perfis que operam pacientes; o perfil Paciente não). */
  canSendWhatsapp?: boolean;
  draftRestored?: boolean;
  /** #460: cadastro iniciado por "Repetir cirurgia"; itens da origem que não puderam ser copiados. */
  repeatNotCopied?: string[] | null;
  onRepeatSurgery?: () => void;
  /** "Paciente desistiu" e "Desfazer" (só na edição, com permissão de editar). */
  onDeclineSurgery?: () => void;
  onUndoSurgeryDecline?: () => void;
  onDiscardDraft?: () => void;
};

const medicalTeamFields = {
  medico: { idKey: 'medicoUserId', nameKey: 'medico' },
  medicoAuxiliar1: { idKey: 'medicoAuxiliar1UserId', nameKey: 'medicoAuxiliar1' },
  medicoAuxiliar2: { idKey: 'medicoAuxiliar2UserId', nameKey: 'medicoAuxiliar2' },
} as const;

export function PatientForm({
  canEditPatients,
  editingPacienteId,
  editingPaciente,
  patientReadOnly,
  pacienteFormData,
  pacienteFormError,
  pacienteFormLoading,
  pendingPatientFiles,
  patientFileInputKey,
  sessionToken,
  hospitais,
  hospitaisError,
  medicalUsers,
  convenios,
  conveniosError,
  opmeFornecedores,
  opmeFornecedoresError,
  companyName,
  setPacienteFormData,
  onClose,
  onSubmit,
  onOpenCbhpmModal,
  onRemovePacienteProcedimento,
  onPacienteFilesChange,
  onRemovePendingPatientFile,
  onDeletePacienteArquivo,
  onOpenPacienteObservacoes,
  canViewAudit = false,
  onScheduleInAgenda,
  canSendWhatsapp = false,
  draftRestored = false,
  repeatNotCopied,
  onRepeatSurgery,
  onDeclineSurgery,
  onUndoSurgeryDecline,
  onDiscardDraft,
}: PatientFormProps) {
  // Remonta o toast a cada tentativa de salvar, mesmo com a mesma mensagem.
  const [submitAttempt, setSubmitAttempt] = useState(0);
  // Erro ligado a um campo (obrigatório vazio, inválido ou exigido pela clínica): a tela vai até o campo, põe o foco
  // e o destaca com a mensagem logo abaixo dele. Sem o campo na tela (ou bloqueado), a mensagem fica no rodapé.
  const errorTarget = useMemo(() => (pacienteFormError && !isConsolidationClearForbiddenMessage(pacienteFormError)
    ? getPatientFormErrorTarget(pacienteFormError) : null), [pacienteFormError]);
  const [unfocusedError, setUnfocusedError] = useState({ message: '', attempt: -1 });
  useEffect(() => {
    if (!errorTarget) return;
    const frame = requestAnimationFrame(() => {
      if (!focusPatientFormErrorField(errorTarget, pacienteFormError)) setUnfocusedError({ message: pacienteFormError, attempt: submitAttempt });
    });
    return () => cancelAnimationFrame(frame);
  }, [errorTarget, pacienteFormError, submitAttempt]);
  useEffect(() => { if (!pacienteFormError) clearPatientFormErrorField(); }, [pacienteFormError]);
  useEffect(() => clearPatientFormErrorField, []);
  const errorAtField = Boolean(errorTarget)
    && !(unfocusedError.message === pacienteFormError && unfocusedError.attempt === submitAttempt);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [appealOpen, setAppealOpen] = useState(false);
  // Abas da ficha: a trilha de auditoria só existe para paciente salvo e para Administrador/SuperAdministrador.
  const [activeTab, setActiveTab] = useState<'dados' | 'auditoria'>('dados');
  const showAuditTab = canViewAudit && Boolean(editingPaciente);
  const auditTabActive = showAuditTab && activeTab === 'auditoria';
  const formReadOnly = patientReadOnly || (editingPacienteId ? !canEditPatients : false);
  const canSubmitForm = !formReadOnly && (!editingPacienteId || canEditPatients);
  const { exportLoading, exportError, handleExport } = usePatientFormExport({ editingPacienteId, sessionToken, pacienteFormData, companyName });
  const estimatedValue = pacienteFormData.procedimentos.reduce((total, procedimento) => total + (procedimento.valorReferencia ?? 0), 0);
  const hasExportableFormData = pacienteFormData.nomePaciente.trim().length > 0
    && pacienteFormData.hospital.trim().length > 0
    && pacienteFormData.procedimentos.length > 0;
  const canExportForm = Boolean(editingPacienteId || hasExportableFormData);

  const isMedicalUserSelectedElsewhere = (field: MedicalTeamField, userId: number) => (
    Object.entries(medicalTeamFields).some(([currentField, config]) => field !== 'medico' && currentField !== 'medico' && currentField !== field && pacienteFormData[config.idKey] === userId)
  );
  const getMedicalOptions = (field: MedicalTeamField) => medicalUsers
    .filter((user) => !isMedicalUserSelectedElsewhere(field, user.id))
    .map((user) => formatPersonName(user.nome));
  const updateMedicalTeamMember = (field: MedicalTeamField, value: string) => {
    const config = medicalTeamFields[field];
    const selectedUser = findMedicalUserByName(medicalUsers, value);
    setPacienteFormData((current) => ({ ...current, [config.idKey]: selectedUser?.id ?? null, [config.nameKey]: selectedUser?.nome ?? '' }));
  };

  useEffect(() => {
    const calculatedGlosa = getCalculatedGlosaValue(estimatedValue, pacienteFormData.pagamento);
    setPacienteFormData((current) => current.repasseGlosa === calculatedGlosa ? current : { ...current, repasseGlosa: calculatedGlosa });
  }, [estimatedValue, pacienteFormData.pagamento, setPacienteFormData]);

  return (
    <FormPanel className="module-form-panel patient-form-panel" data-tour="patients-form" role="region" aria-label="Ficha do paciente">
      <div className="panel-title patient-form-header">
        <div>
          <span className="eyebrow">{editingPacienteId ? formReadOnly ? 'Visualização · Ficha do paciente' : 'Edição · Ficha do paciente' : 'Cadastro · Ficha do paciente'}</span>
          <h2>{editingPacienteId ? formReadOnly ? 'Visualizar paciente' : 'Editar paciente' : 'Novo paciente'}</h2>
          {editingPaciente && <p className="patient-form-patient-name">{formatPersonName(editingPaciente.nomePaciente)}</p>}
        </div>
        <div className="panel-title-actions" data-tour="patients-file-actions">
          {editingPaciente && onScheduleInAgenda && <Button variant="ghost" className="patient-form-schedule" onClick={onScheduleInAgenda} disabled={pacienteFormLoading} aria-label="Agendar na agenda">
            <CalendarPlus size={16} aria-hidden="true" />Agendar<span className="patient-form-schedule-suffix">na agenda</span>
          </Button>}
          {editingPaciente && onRepeatSurgery && <Button variant="ghost" className="patient-form-repeat" data-tour="patients-repeat" onClick={onRepeatSurgery} disabled={pacienteFormLoading} aria-label="Repetir cirurgia"
            title="Abre um cadastro novo com a equipe, o hospital, o convênio, o OPME e os procedimentos desta cirurgia">
            <Repeat2 size={16} aria-hidden="true" />Repetir<span className="patient-form-schedule-suffix">cirurgia</span>
          </Button>}
          {editingPaciente && canSendWhatsapp && <Button variant="ghost" className="patient-form-whatsapp" onClick={() => setWhatsappOpen(true)} disabled={pacienteFormLoading}>
            <MessageCircle size={16} aria-hidden="true" />WhatsApp
          </Button>}
          {whatsappOpen && editingPaciente && <PatientWhatsappDialog token={sessionToken} paciente={editingPaciente} onClose={() => setWhatsappOpen(false)} />}
          {appealOpen && editingPaciente && <AppealLetterDialog token={sessionToken} pacienteId={editingPaciente.id} onClose={() => setAppealOpen(false)}
            onSent={(dataEnvioRecursoGlosa) => setPacienteFormData((current) => ({ ...current, dataEnvioRecursoGlosa }))} />}
          {/* Em "Novo paciente" a exportação só aparece quando já há dados para a ficha. */}
          {canExportForm && <div className="patient-form-exports" role="group" aria-label="Exportar ficha individual">
            <Button variant="ghost" className="export-pdf-btn" disabled={exportLoading != null} onClick={() => void handleExport('pdf')}><FileDown size={16} aria-hidden="true" />{exportLoading === 'pdf' ? 'Gerando PDF...' : 'Exportar ficha PDF'}</Button>
            <Button variant="ghost" className="export-xlsx-btn" disabled={exportLoading != null} onClick={() => void handleExport('xlsx')}><FileDown size={16} aria-hidden="true" />{exportLoading === 'xlsx' ? 'Gerando planilha...' : 'Exportar ficha Excel'}</Button>
          </div>}
          {/* Celular: os dois botões viram um menu "Exportar ficha" (CSS alterna entre um e outro). */}
          {canExportForm && <PopoverMenu label="Exportar ficha" triggerClassName="ghost-button patient-form-export-menu" disabled={exportLoading != null}
            trigger={<><FileDown size={16} aria-hidden="true" />{exportLoading ? 'Gerando...' : 'Exportar ficha'}<ChevronDown size={16} aria-hidden="true" /></>}
            panelLabel="Exportar ficha individual" panelClassName="patient-form-export-panel">
            <Button variant="ghost" className="export-pdf-btn" disabled={exportLoading != null} onClick={() => void handleExport('pdf')}><FileDown size={16} aria-hidden="true" />Exportar ficha PDF</Button>
            <Button variant="ghost" className="export-xlsx-btn" disabled={exportLoading != null} onClick={() => void handleExport('xlsx')}><FileDown size={16} aria-hidden="true" />Exportar ficha Excel</Button>
          </PopoverMenu>}
          <IconButton label="Voltar para lista" tone="muted" onClick={onClose} disabled={pacienteFormLoading}><X size={18} /></IconButton>
        </div>
      </div>
      {exportError && <AlertMessage type="error">{exportError}</AlertMessage>}
      {repeatNotCopied && !editingPacienteId && (
        <div className="alert warning patient-draft-notice" role="status">
          <span>Equipe, hospital, convênio, OPME e procedimentos copiados da cirurgia anterior. Preencha o paciente e as datas; nada é gravado até você salvar.
            {repeatNotCopied.length > 0 && <> <strong>Não copiado, por não estar mais disponível: {repeatNotCopied.join(', ')}.</strong></>}</span>
          {onDiscardDraft && <Button variant="ghost" onClick={onDiscardDraft} disabled={pacienteFormLoading}>Começar em branco</Button>}
        </div>
      )}
      {draftRestored && !editingPacienteId && (
        <div className="alert warning patient-draft-notice" role="status">
          <span>Rascunho restaurado: o que você tinha digitado voltou. Fotos e anexos precisam ser selecionados de novo.</span>
          {onDiscardDraft && <Button variant="ghost" onClick={onDiscardDraft} disabled={pacienteFormLoading}>Descartar rascunho</Button>}
        </div>
      )}
      {showAuditTab && (
        <div className="patient-form-tabs" role="tablist" aria-label="Seções da ficha do paciente">
          <button type="button" role="tab" id="patient-tab-dados" aria-controls="patient-tabpanel-dados"
            aria-selected={!auditTabActive} className={!auditTabActive ? 'is-active' : ''} style={{ '--tab-tint': 'var(--hue-blue)' } as CSSProperties} onClick={() => setActiveTab('dados')}>
            <ClipboardList size={18} aria-hidden="true" />Dados do paciente
          </button>
          <button type="button" role="tab" id="patient-tab-auditoria" aria-controls="patient-tabpanel-auditoria"
            aria-selected={auditTabActive} className={auditTabActive ? 'is-active' : ''} style={{ '--tab-tint': 'var(--hue-violet)' } as CSSProperties} onClick={() => setActiveTab('auditoria')}>
            <History size={18} aria-hidden="true" />Trilha de auditoria
          </button>
        </div>
      )}
      {auditTabActive && editingPaciente && (
        <div id="patient-tabpanel-auditoria" role="tabpanel" aria-labelledby="patient-tab-auditoria" className="patient-audit-tabpanel">
          <p className="patient-form-guidance">Quem acessou ou alterou este paciente, inclusive inativações, reativações e atendimentos (somente administradores).</p>
          <PatientAuditSection pacienteId={editingPaciente.id} sessionToken={sessionToken} />
        </div>
      )}
      {/* A aba de dados fica montada (escondida) para não perder alterações ainda não salvas. */}
      <div id="patient-tabpanel-dados" role={showAuditTab ? 'tabpanel' : undefined}
        aria-labelledby={showAuditTab ? 'patient-tab-dados' : undefined} hidden={auditTabActive}>
      <p className="patient-form-guidance">{formReadOnly ? 'Ficha disponível somente para consulta.' : <>
        <span className="patient-form-guidance-long">Preencha o paciente, o hospital, pelo menos um médico e um procedimento. Os demais campos são opcionais. Campos com * são obrigatórios.</span>
        <span className="patient-form-guidance-short">Campos com * são obrigatórios.</span></>}</p>
      <div className="patient-form-body">
      <PatientFormSectionNav />
      <form className="stack patient-form-layout" onSubmit={(event) => { setSubmitAttempt((value) => value + 1); onSubmit(event); }} onInvalid={focusFirstInvalidFormField} aria-busy={pacienteFormLoading}>
        <fieldset className="form-fieldset patient-form-fields" disabled={formReadOnly || pacienteFormLoading} data-tour="patients-identification">
          <legend className="sr-only">Dados da ficha do paciente</legend>
          <PatientFormSection id={PATIENT_FORM_SECTIONS.principal.id} columns={3} title="Dados principais">
            <PatientIdentificationSection formData={pacienteFormData} setFormData={setPacienteFormData}
              onDeclineSurgery={onDeclineSurgery} onUndoSurgeryDecline={onUndoSurgeryDecline} busy={pacienteFormLoading} />
          </PatientFormSection>
          <PatientClinicalSection
            formData={pacienteFormData}
            setFormData={setPacienteFormData}
            formReadOnly={formReadOnly}
            hospitais={hospitais}
            hospitaisError={hospitaisError}
            convenios={convenios}
            conveniosError={conveniosError}
            opmeFornecedores={opmeFornecedores}
            opmeFornecedoresError={opmeFornecedoresError}
            medicalUsersAvailable={medicalUsers.length > 0}
            getMedicalOptions={getMedicalOptions}
            updateMedicalTeamMember={updateMedicalTeamMember}
          />
          <PatientFormSection id={PATIENT_FORM_SECTIONS.procedimentos.id} required title="Procedimentos">
            <PatientProceduresSection procedimentos={pacienteFormData.procedimentos} formReadOnly={formReadOnly} onOpen={onOpenCbhpmModal} onRemove={onRemovePacienteProcedimento} />
          </PatientFormSection>
          <PatientFormSection id={PATIENT_FORM_SECTIONS.financeiro.id} title="Financeiro">
            <PatientFinancialSection formData={pacienteFormData} setFormData={setPacienteFormData} estimatedValue={estimatedValue}
              sessionToken={sessionToken} onOpenAppealLetter={editingPaciente && !formReadOnly ? () => setAppealOpen(true) : undefined} />
          </PatientFormSection>
          <PatientFormSection id={PATIENT_FORM_SECTIONS.complementares.id} title="Informações complementares">
            <PatientAdditionalInfoSection editingPacienteId={editingPacienteId} formData={pacienteFormData} setFormData={setPacienteFormData} onOpen={onOpenPacienteObservacoes} />
          </PatientFormSection>
          <PatientFormSection id={PATIENT_FORM_SECTIONS.arquivos.id} title="Arquivos" description="Anexe documentos de até 10 MB cada. Os arquivos selecionados são enviados ao salvar o paciente.">
            <PatientFilesSection
              formReadOnly={formReadOnly}
              canEditPatients={canEditPatients}
              editingPaciente={editingPaciente}
              pendingFiles={pendingPatientFiles}
              inputKey={patientFileInputKey}
              sessionToken={sessionToken}
              onFilesChange={onPacienteFilesChange}
              onRemovePending={onRemovePendingPatientFile}
              onDelete={onDeletePacienteArquivo}
            />
          </PatientFormSection>
        </fieldset>
        {pacienteFormError && (isConsolidationClearForbiddenMessage(pacienteFormError)
          ? <ToastMessage key={submitAttempt} type="error" icon={<CalendarX2 size={17} aria-hidden="true" />}>{pacienteFormError}</ToastMessage>
          : !errorAtField && <PatientFormError message={pacienteFormError} />)}
        <div className="patient-form-actions">
          <Button onClick={onClose} disabled={pacienteFormLoading}>{formReadOnly ? 'Voltar à listagem' : 'Cancelar'}</Button>
          {canSubmitForm && <Button variant="primary" type="submit" disabled={pacienteFormLoading} data-tour="patients-save">{editingPacienteId ? <Save size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}{pacienteFormLoading ? 'Salvando...' : editingPacienteId ? 'Salvar alterações' : 'Cadastrar paciente'}</Button>}
        </div>
      </form>
      </div>
      </div>
    </FormPanel>
  );
}
