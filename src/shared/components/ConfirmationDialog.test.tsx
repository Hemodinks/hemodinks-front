import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useConfirmationDialog, type ConfirmationRequest } from './ConfirmationDialog';

function Harness({ request }: { request: ConfirmationRequest }) {
  const { confirmAction, confirmationDialog } = useConfirmationDialog();
  return <><button type="button" onClick={() => confirmAction(request)}>Abrir</button>{confirmationDialog}</>;
}

describe('diálogo de confirmação com motivo', () => {
  it('exige o motivo, limita a 500 caracteres e entrega o texto sem espaços nas pontas', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness request={{ tone: 'delete', title: 'Inativar paciente?', message: 'Confirme.',
      reason: { label: 'Motivo (obrigatório)', maxLength: 500 }, onConfirm }} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    const confirm = screen.getByRole('button', { name: 'Sim' });
    expect(confirm).toBeDisabled();
    const textarea = screen.getByLabelText('Motivo (obrigatório)');
    expect(textarea).toHaveAttribute('maxLength', '500');
    await user.type(textarea, '   ');
    expect(confirm).toBeDisabled();
    await user.clear(textarea);
    await user.type(textarea, '  Paciente transferido  ');
    expect(screen.getByText('24/500 caracteres')).toBeInTheDocument();
    await user.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith('Paciente transferido');
  });

  it('sem motivo continua confirmando direto', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness request={{ tone: 'update', title: 'Salvar?', message: 'Confirme.', onConfirm }} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sim' }));
    expect(onConfirm).toHaveBeenCalledWith(undefined);
  });

  it('mostra título acima, ícone e aviso personalizados', async () => {
    const user = userEvent.setup();
    render(<Harness request={{ tone: 'update', eyebrow: 'Nova cirurgia', icon: <span data-testid="icone" />, title: 'Repetir cirurgia?',
      message: 'Abre um cadastro novo.', warning: 'As alterações não salvas serão perdidas.', confirmLabel: 'Repetir cirurgia', onConfirm: vi.fn() }} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.getByText('Nova cirurgia')).toBeInTheDocument();
    expect(screen.queryByText('Confirmar alteração')).not.toBeInTheDocument();
    expect(screen.getByTestId('icone')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('As alterações não salvas serão perdidas.');
    expect(screen.getByRole('button', { name: 'Repetir cirurgia' })).toBeEnabled();
  });

  it('sem aviso não mostra a faixa de alerta', async () => {
    const user = userEvent.setup();
    render(<Harness request={{ tone: 'delete', title: 'Excluir?', message: 'Confirme.', onConfirm: vi.fn() }} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.getByText('Confirmar exclusão')).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('com escolha, exige uma opção e entrega o valor escolhido', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness request={{ tone: 'update', title: 'Paciente desistiu da cirurgia?', message: 'Confirme.', confirmLabel: 'Marcar como declinada',
      choice: { label: 'Motivo', options: [{ value: 'DesistenciaPaciente', label: 'Desistência do paciente' }, { value: 'Obito', label: 'Óbito' }] }, onConfirm }} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const confirm = screen.getByRole('button', { name: 'Marcar como declinada' });
    expect(confirm).toBeDisabled();
    expect(screen.getByRole('group', { name: 'Motivo' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Óbito' }));
    await user.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith('Obito');
  });

  it('com "Outro", pede a descrição (até 500), só confirma com texto e entrega motivo e descrição', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Harness request={{ tone: 'update', title: 'Paciente desistiu da cirurgia?', message: 'Confirme.', confirmLabel: 'Marcar como declinada',
      size: 'wide', notes: ['Sai de não consolidadas.'],
      choice: { label: 'Motivo', options: [{ value: 'Obito', label: 'Óbito' }, { value: 'Outro', label: 'Outro motivo' }],
        detail: { whenValue: 'Outro', label: 'Descreva o motivo', maxLength: 500 } }, onConfirm }} />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.getByRole('dialog')).toHaveClass('wide');
    expect(screen.getByRole('list', { name: 'O que acontece' })).toHaveTextContent('Sai de não consolidadas.');
    expect(screen.queryByLabelText('Descreva o motivo')).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Outro motivo' }));
    const detail = screen.getByLabelText('Descreva o motivo');
    const confirm = screen.getByRole('button', { name: 'Marcar como declinada' });
    expect(detail).toBeRequired();
    expect(confirm).toBeDisabled();
    await user.type(detail, '   ');
    expect(confirm).toBeDisabled();
    await user.clear(detail);
    await user.click(detail);
    await user.paste('x'.repeat(520));
    expect(detail).toHaveValue('x'.repeat(500));
    expect(screen.getByText('500/500 caracteres')).toBeInTheDocument();
    await user.clear(detail);
    await user.type(detail, '  Mudou de cidade  ');
    expect(confirm).toBeEnabled();

    // Trocar para um motivo do catálogo esconde o campo e não envia a descrição.
    await user.click(screen.getByRole('radio', { name: 'Óbito' }));
    expect(screen.queryByLabelText('Descreva o motivo')).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Outro motivo' }));
    await user.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith('Outro', 'Mudou de cidade');
  });
});
