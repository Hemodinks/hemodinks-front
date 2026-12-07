import { beforeEach, describe, expect, it } from 'vitest';
import { emptyPacienteForm } from './patientUtils';
import { clearAllPatientDrafts, clearPatientDraft, hasPatientDraftContent, loadPatientDraft, savePatientDraft } from './patientDraft';

describe('rascunho do novo paciente (#371)', () => {
  beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });

  it('ignora o formulário vazio e os campos preenchidos automaticamente', () => {
    expect(hasPatientDraftContent(emptyPacienteForm)).toBe(false);
    expect(hasPatientDraftContent({ ...emptyPacienteForm, medicoUserId: 7, medico: 'Dra. Ana' })).toBe(false);
    savePatientDraft('1:7', { ...emptyPacienteForm, medicoUserId: 7, medico: 'Dra. Ana' });
    expect(sessionStorage.length).toBe(0);
  });

  it('salva só no sessionStorage, separado por clínica e usuário, sem a foto', () => {
    savePatientDraft('1:7', { ...emptyPacienteForm, nomePaciente: 'Maria', fotoPerfil: 'data:image/png;base64,AAA' });
    expect(localStorage.length).toBe(0);
    expect(loadPatientDraft('1:7')).toMatchObject({ nomePaciente: 'Maria', fotoPerfil: null });
    expect(loadPatientDraft('2:7')).toBeNull();
    expect(loadPatientDraft('1:8')).toBeNull();
  });

  it('apaga quando o formulário volta a ficar vazio, ao cancelar e ao sair', () => {
    savePatientDraft('1:7', { ...emptyPacienteForm, nomePaciente: 'Maria' });
    savePatientDraft('1:7', emptyPacienteForm);
    expect(loadPatientDraft('1:7')).toBeNull();

    savePatientDraft('1:7', { ...emptyPacienteForm, nomePaciente: 'Maria' });
    clearPatientDraft('1:7');
    expect(loadPatientDraft('1:7')).toBeNull();

    savePatientDraft('1:7', { ...emptyPacienteForm, nomePaciente: 'Maria' });
    savePatientDraft('2:9', { ...emptyPacienteForm, nomePaciente: 'João' });
    sessionStorage.setItem('outra.chave', 'x');
    clearAllPatientDrafts();
    expect(loadPatientDraft('1:7')).toBeNull();
    expect(loadPatientDraft('2:9')).toBeNull();
    expect(sessionStorage.getItem('outra.chave')).toBe('x');
  });

  it('descarta conteúdo corrompido ou com tipos inválidos', () => {
    sessionStorage.setItem('hemodinks.patients.draft:1:7', '{quebrado');
    expect(loadPatientDraft('1:7')).toBeNull();
    sessionStorage.setItem('hemodinks.patients.draft:1:7', JSON.stringify({ nomePaciente: 42, procedimentos: 'x', outro: 'y' }));
    expect(loadPatientDraft('1:7')).toBeNull();
    sessionStorage.setItem('hemodinks.patients.draft:1:7', JSON.stringify({ nomePaciente: 'Maria', hospitalId: 'x' }));
    expect(loadPatientDraft('1:7')).toMatchObject({ nomePaciente: 'Maria', hospitalId: null });
  });
});
