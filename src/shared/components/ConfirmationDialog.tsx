import { AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { Button } from './ui';
import { Modal } from './Modal';

export type ConfirmationTone = 'delete' | 'update';

export type ConfirmationRequest = {
  tone: ConfirmationTone;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Título curto acima do título; padrão "Confirmar exclusão" / "Confirmar alteração". */
  eyebrow?: string;
  /** Ícone da ação (padrão pelo tom). */
  icon?: ReactNode;
  /** O que será perdido ao confirmar, em destaque. */
  warning?: string;
  // Motivo obrigatorio (ex.: inativar/reativar paciente); o texto digitado vai para onConfirm.
  reason?: { label: string; maxLength: number; hint?: string };
  // Escolha obrigatória de uma lista fixa (ex.: motivo do declínio); o valor escolhido vai para onConfirm.
  // `detail`: texto obrigatório que só aparece com uma opção (ex.: "Outro"); vai como 2º argumento de onConfirm.
  choice?: {
    label: string; options: ReadonlyArray<{ value: string; label: string }>; hint?: string;
    detail?: { whenValue: string; label: string; maxLength: number; placeholder?: string };
  };
  /** O que acontece ao confirmar, em lista discreta abaixo do texto. */
  notes?: ReadonlyArray<string>;
  /** Diálogo mais largo (no desktop as opções da escolha ficam em duas colunas). */
  size?: 'wide';
  onConfirm: (reason?: string, detail?: string) => void | Promise<void>;
};

export type ConfirmAction = (request: ConfirmationRequest) => void;

type ConfirmationDialogProps = ConfirmationRequest & {
  loading: boolean;
  onCancel: () => void;
};

function getToneIcon(tone: ConfirmationTone): ReactNode {
  if (tone === 'delete') {
    return <Trash2 size={24} />;
  }

  return <CheckCircle2 size={24} />;
}

function ConfirmationDialog({
  tone,
  title,
  message,
  confirmLabel = 'Sim',
  cancelLabel = 'Não',
  eyebrow,
  icon,
  warning,
  reason,
  choice,
  notes,
  size,
  loading,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const titleId = `confirmation-${tone}-title`;
  const reasonId = useId();
  const [reasonText, setReasonText] = useState('');
  const [choiceValue, setChoiceValue] = useState('');
  const [detailText, setDetailText] = useState('');
  const detail = choice?.detail && choiceValue === choice.detail.whenValue ? choice.detail : undefined;
  const missingReason = (Boolean(reason) && !reasonText.trim()) || (Boolean(choice) && !choiceValue)
    || (Boolean(detail) && !detailText.trim());

  return (
    <Modal titleId={titleId} className={`confirmation-modal ${tone}${size === 'wide' ? ' wide' : ''}`} onClose={onCancel}>
      <div className="confirmation-header">
        <div className="confirmation-icon" aria-hidden="true">
          {icon ?? getToneIcon(tone)}
        </div>
        <div className="confirmation-copy">
          <span className="eyebrow">{eyebrow ?? (tone === 'delete' ? 'Confirmar exclusão' : 'Confirmar alteração')}</span>
          <h2 id={titleId}>{title}</h2>
          <p>{message}</p>
        </div>
      </div>
      {notes && notes.length > 0 && (
        <ul className="confirmation-notes" aria-label="O que acontece">
          {notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      )}
      {warning && (
        <p className="confirmation-warning" role="note">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{warning}</span>
        </p>
      )}
        {reason && (
          <div className="confirmation-reason">
            <label htmlFor={reasonId}>{reason.label}</label>
            <textarea
              id={reasonId}
              value={reasonText}
              maxLength={reason.maxLength}
              rows={4}
              required
              disabled={loading}
              aria-describedby={reason.hint ? `${reasonId}-hint ${reasonId}-count` : `${reasonId}-count`}
              onChange={(event) => setReasonText(event.target.value.slice(0, reason.maxLength))}
            />
            {reason.hint && <small id={`${reasonId}-hint`} className="confirmation-reason-hint">{reason.hint}</small>}
            <small id={`${reasonId}-count`} aria-live="polite">{reasonText.length}/{reason.maxLength} caracteres</small>
          </div>
        )}
        {choice && (
          <fieldset className="confirmation-choice" disabled={loading}>
            <legend>{choice.label}</legend>
            <div className="confirmation-choice-options">
              {choice.options.map((option) => (
                <label key={option.value} className={choiceValue === option.value ? 'selected' : undefined}>
                  <input type="radio" name={reasonId} value={option.value} checked={choiceValue === option.value}
                    onChange={() => setChoiceValue(option.value)} />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
            {choice.hint && <small className="confirmation-reason-hint">{choice.hint}</small>}
          </fieldset>
        )}
        {detail && (
          <div className="confirmation-reason confirmation-detail">
            <label htmlFor={`${reasonId}-detail`}>{detail.label}</label>
            <textarea
              id={`${reasonId}-detail`}
              value={detailText}
              maxLength={detail.maxLength}
              rows={3}
              required
              placeholder={detail.placeholder}
              disabled={loading}
              aria-describedby={`${reasonId}-detail-count`}
              onChange={(event) => setDetailText(event.target.value.slice(0, detail.maxLength))}
            />
            <small id={`${reasonId}-detail-count`} aria-live="polite">{detailText.length}/{detail.maxLength} caracteres</small>
          </div>
        )}
      <div className="confirmation-actions">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={tone === 'delete' ? 'danger-ghost' : 'primary'}
          onClick={() => {
            const value = reason ? reasonText.trim() : choice ? choiceValue : undefined;
            void (detail ? onConfirm(value, detailText.trim()) : onConfirm(value));
          }}
          disabled={loading || missingReason}
        >
          {loading ? 'Aguarde...' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function useConfirmationDialog() {
  const [request, setRequest] = useState<ConfirmationRequest | null>(null);
  const [loading, setLoading] = useState(false);

  const close = () => {
    if (!loading) {
      setRequest(null);
    }
  };

  const confirmAction: ConfirmAction = (nextRequest) => {
    setRequest(nextRequest);
  };

  const handleConfirm = async (reason?: string, detail?: string) => {
    if (!request) {
      return;
    }

    setLoading(true);

    try {
      await (detail === undefined ? request.onConfirm(reason) : request.onConfirm(reason, detail));
      setRequest(null);
    } finally {
      setLoading(false);
    }
  };

  return {
    confirmAction,
    confirmationDialog: request ? (
      <ConfirmationDialog
        {...request}
        loading={loading}
        onCancel={close}
        onConfirm={handleConfirm}
      />
    ) : null,
  };
}
