import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { PacienteFormData } from '../../../types';
import { emptyPacienteForm, toPacientePayload, validatePacienteForm } from '../patientUtils';
import { PatientIdentificationSection } from './PatientIdentificationSection';

describe('issue245: status da cirurgia no cadastro', () => {
  it('mostra Não consolidada por padrão e Consolidada ao preencher a data da consolidação', async () => {
    function Form() {
      const [formData, setFormData] = useState<PacienteFormData>(emptyPacienteForm);
      return <PatientIdentificationSection formData={formData} setFormData={setFormData} />;
    }
    render(<Form />);
    const indicator = screen.getByRole('status');
    expect(indicator).toHaveTextContent('Status da cirurgiaNão consolidada');
    await userEvent.type(screen.getByLabelText('Cirurgias Consolidadas'), '01102026');
    expect(indicator).toHaveTextContent('Status da cirurgiaConsolidada');
    await userEvent.clear(screen.getByLabelText('Cirurgias Consolidadas'));
    expect(indicator).toHaveTextContent('Não consolidada');
  });
});

describe('telefone do paciente (usado no WhatsApp)', () => {
  it('aplica a máscara, valida celular com DDD e envia no formato +55', async () => {
    let latest = emptyPacienteForm;
    function Form() {
      const [formData, setFormData] = useState<PacienteFormData>(emptyPacienteForm);
      latest = formData;
      return <PatientIdentificationSection formData={formData} setFormData={setFormData} />;
    }
    render(<Form />);
    const field = screen.getByLabelText('Telefone (WhatsApp)');
    await userEvent.type(field, '34994043678');
    expect(field).toHaveValue('+55 (34) 99404-3678');
    expect(toPacientePayload(latest).telefone).toBe('+5534994043678');

    const base = { ...emptyPacienteForm, nomePaciente: 'Zeca', hospital: 'UMC', medico: 'Dr. A' };
    expect(validatePacienteForm({ ...base, telefone: '+55 (34) 3333-4444' })).toBe('Informe um celular brasileiro válido com DDD para o paciente.');
    expect(validatePacienteForm({ ...base, telefone: '' })).not.toContain('celular');
    expect(validatePacienteForm({ ...base, telefone: '+55 (34) 99404-3678' })).not.toContain('celular');
  });
});

describe('e-mail de contato do paciente', () => {
  it('é opcional, limitado a 255 caracteres, validado e enviado como emailContato', async () => {
    let latest = emptyPacienteForm;
    function Form() {
      const [formData, setFormData] = useState<PacienteFormData>(emptyPacienteForm);
      latest = formData;
      return <PatientIdentificationSection formData={formData} setFormData={setFormData} />;
    }
    render(<Form />);
    const field = screen.getByLabelText('E-mail');
    expect(field).toHaveAttribute('maxLength', '255');
    expect(screen.getByLabelText('Paciente')).toHaveAttribute('maxLength', '255');
    expect(screen.getByLabelText('Telefone (WhatsApp)')).toHaveAttribute('maxLength', '19');
    await userEvent.type(field, ' zeca@exemplo.com ');
    expect(toPacientePayload(latest).emailContato).toBe('zeca@exemplo.com');

    const base = { ...emptyPacienteForm, nomePaciente: 'Zeca', hospital: 'UMC', medico: 'Dr. A' };
    expect(validatePacienteForm({ ...base, emailContato: 'sem-arroba' })).toBe('Informe um e-mail válido para o paciente.');
    expect(validatePacienteForm({ ...base, emailContato: '' })).not.toContain('e-mail');
    expect(validatePacienteForm({ ...base, emailContato: 'zeca@exemplo.com' })).not.toContain('e-mail');
  });
});

describe('cirurgia declinada no cadastro', () => {
  it('oferece "Paciente desistiu" só para cirurgia não consolidada e com a ação disponível', async () => {
    const onDecline = vi.fn();
    const { rerender } = render(<PatientIdentificationSection formData={emptyPacienteForm} setFormData={vi.fn()} onDeclineSurgery={onDecline} />);
    await userEvent.click(screen.getByRole('button', { name: 'Paciente desistiu' }));
    expect(onDecline).toHaveBeenCalledTimes(1);
    rerender(<PatientIdentificationSection formData={{ ...emptyPacienteForm, dataAtendimento: '01/10/2026' }} setFormData={vi.fn()} onDeclineSurgery={onDecline} />);
    expect(screen.queryByRole('button', { name: 'Paciente desistiu' })).not.toBeInTheDocument();
    rerender(<PatientIdentificationSection formData={emptyPacienteForm} setFormData={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Paciente desistiu' })).not.toBeInTheDocument();
  });

  it('mostra Declinada com data e motivo, bloqueia a consolidação e permite desfazer', async () => {
    const onUndo = vi.fn();
    render(<PatientIdentificationSection formData={{ ...emptyPacienteForm, dataDeclinio: '2026-12-20T10:00:00', motivoDeclinio: 'DesistenciaPaciente' }}
      setFormData={vi.fn()} onDeclineSurgery={vi.fn()} onUndoSurgeryDecline={onUndo} />);
    const indicator = screen.getByRole('status');
    expect(indicator).toHaveTextContent('Declinada');
    expect(indicator).toHaveTextContent('em 20/12/2026 · Desistência do paciente');
    expect(screen.getByLabelText('Cirurgias Consolidadas')).toBeDisabled();
    expect(screen.getByText('Para consolidar, desfaça o declínio.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Paciente desistiu' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('com "Outro", mostra a descrição junto do motivo', () => {
    render(<PatientIdentificationSection formData={{ ...emptyPacienteForm, dataDeclinio: '2026-12-20T10:00:00', motivoDeclinio: 'Outro',
      descricaoMotivoDeclinio: 'Mudou de cidade' }} setFormData={vi.fn()} onUndoSurgeryDecline={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('em 20/12/2026 · Outro motivo: Mudou de cidade');
  });
});
