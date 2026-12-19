import { type FormEvent, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp, Frown, Heart, Lightbulb, Paperclip, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import { Modal } from '../../shared/components/Modal';
import { AlertMessage, Button, IconButton } from '../../shared/components/ui';
import { ApiError } from '../../services/api';
import { sendSupportMessage, type SupportMessageType } from '../../services';
import { getErrorMessage } from '../../shared/utils/formatters';
import { SUPPORT_HOURS } from '../../shared/support';
import type { AuthSession } from '../../types';
import './support-message.css';
import { trackUsage } from '../usage/usageTracker';

const TYPES: { value: SupportMessageType; label: string; icon: typeof CircleHelp }[] = [
  { value: 'duvida', label: 'Dúvida', icon: CircleHelp },
  { value: 'sugestao', label: 'Sugestão', icon: Lightbulb },
  { value: 'reclamacao', label: 'Reclamação', icon: Frown },
  { value: 'elogio', label: 'Elogio', icon: Heart },
];

// Mesmos limites da API (SupportLimits): conferidos aqui só para avisar antes de enviar.
const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
const SUBJECT_MAX = 120;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 5000;
const ACCEPT = '.png,.jpg,.jpeg,.pdf,.txt,.log,.csv';
const ALLOWED = /\.(png|jpe?g|pdf|txt|log|csv)$/i;

const formatSize = (bytes: number) => bytes >= 1024 * 1024
  ? `${(bytes / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`
  : `${Math.max(1, Math.round(bytes / 1024))} KB`;

type Props = { session: AuthSession; onClose: () => void };

// "Deixe sua mensagem": vai por email ao suporte (com os anexos) e avisa o SuperAdmin no sistema.
// Nome e email são os da sessão; o servidor ignora qualquer outro valor.
export function SupportMessageDialog({ session, onClose }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const subjectId = useId();
  const messageId = useId();
  const filesId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [tipo, setTipo] = useState<SupportMessageType>('duvida');
  const [assunto, setAssunto] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [anexos, setAnexos] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const addFiles = (list: FileList | null) => {
    if (!list?.length) return;
    const next = [...anexos];
    for (const file of Array.from(list)) {
      if (!ALLOWED.test(file.name)) { setError(`"${file.name}": use PNG, JPG, PDF, TXT, LOG ou CSV.`); continue; }
      if (file.size > MAX_FILE_BYTES) { setError(`"${file.name}" tem mais de 5 MB.`); continue; }
      if (next.length >= MAX_FILES) { setError(`Envie no máximo ${MAX_FILES} anexos.`); break; }
      if (next.reduce((sum, item) => sum + item.size, 0) + file.size > MAX_TOTAL_BYTES) {
        setError('Os anexos devem somar no máximo 10 MB.'); break;
      }
      next.push(file);
    }
    setAnexos(next);
    if (fileInput.current) fileInput.current.value = '';
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const subject = assunto.trim();
    const body = mensagem.trim();
    if (subject.length < 3) { setError('Informe um assunto com pelo menos 3 caracteres.'); return; }
    if (body.length < MESSAGE_MIN) { setError(`Escreva uma mensagem com pelo menos ${MESSAGE_MIN} caracteres.`); return; }
    setSending(true);
    try {
      await sendSupportMessage({ tipo, assunto: subject, mensagem: body, anexos }, session.token);
      trackUsage('acao:mensagem-suporte');
      setSent(true);
    } catch (caught) {
      setError(caught instanceof ApiError && caught.status === 429
        ? 'Você enviou várias mensagens em pouco tempo. Tente novamente mais tarde.'
        : getErrorMessage(caught) || 'Não foi possível enviar a mensagem. Tente novamente.');
    } finally {
      setSending(false);
    }
  };

  const close = () => { if (!sending) onClose(); };

  return createPortal(
    <Modal titleId={titleId} descriptionId={descriptionId} className="support-message-modal" onClose={close}>
      <header className="support-message-heading">
        <div>
          <span className="eyebrow">Suporte HemoDinks</span>
          <h2 id={titleId}>Deixe sua mensagem</h2>
        </div>
        <IconButton label="Fechar mensagem ao suporte" tone="muted" onClick={close} disabled={sending}><X size={20} aria-hidden="true" /></IconButton>
      </header>

      {sent ? (
        <div className="support-message-sent" role="status">
          <Send size={28} aria-hidden="true" />
          <strong>Mensagem enviada</strong>
          <p id={descriptionId}>Recebemos sua mensagem e responderemos no seu email. {SUPPORT_HOURS}.</p>
          <Button type="button" variant="primary" onClick={onClose}>Fechar</Button>
        </div>
      ) : (
        <form className="support-message-form" onSubmit={(event) => void submit(event)} noValidate>
          {/* Região com rolagem: focável para rolar pelo teclado; o rodapé com os botões fica sempre visível. */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <div className="support-message-body" role="region" aria-label="Campos da mensagem" tabIndex={0}>
          <p id={descriptionId} className="support-message-intro">
            A mensagem vai por email para o suporte, com os anexos. Responderemos no email abaixo. {SUPPORT_HOURS}.
          </p>

          <dl className="support-message-identity" aria-label="Quem está enviando">
            <div><dt>Nome</dt><dd>{session.user.nome}</dd></div>
            <div><dt>Email</dt><dd>{session.user.email}</dd></div>
          </dl>

          <fieldset className="support-message-types">
            <legend>Tipo de mensagem</legend>
            {TYPES.map(({ value, label, icon: Icon }) => (
              <label key={value} className={tipo === value ? 'is-selected' : undefined} data-tone={value}>
                <input type="radio" name="tipo" value={value} checked={tipo === value} onChange={() => setTipo(value)} />
                <Icon size={16} aria-hidden="true" />{label}
              </label>
            ))}
          </fieldset>

          <label htmlFor={subjectId}>Assunto</label>
          <input id={subjectId} value={assunto} maxLength={SUBJECT_MAX} required autoComplete="off"
            onChange={(event) => setAssunto(event.target.value.replace(/[\r\n]/g, ' '))} />

          <label htmlFor={messageId}>Mensagem</label>
          <textarea id={messageId} value={mensagem} maxLength={MESSAGE_MAX} rows={6} required
            aria-describedby={`${messageId}-count`} onChange={(event) => setMensagem(event.target.value)} />
          <small id={`${messageId}-count`} className="support-message-count">{mensagem.length} / {MESSAGE_MAX}</small>

          <div className="support-message-files">
            <label htmlFor={filesId} className="ghost-button support-message-attach">
              <Paperclip size={16} aria-hidden="true" />Anexar arquivos
            </label>
            <input ref={fileInput} id={filesId} type="file" multiple accept={ACCEPT} className="sr-only"
              aria-describedby={`${filesId}-hint`} disabled={anexos.length >= MAX_FILES}
              onChange={(event) => addFiles(event.target.files)} />
            <small id={`${filesId}-hint`}>Prints (PNG, JPG), PDF ou logs (TXT, LOG, CSV). Até 3 arquivos, 5 MB cada, 10 MB no total.</small>
            {anexos.length > 0 && (
              <ul aria-label="Anexos">
                {anexos.map((file, index) => (
                  <li key={`${file.name}-${index}`}>
                    <span>{file.name}</span><small>{formatSize(file.size)}</small>
                    <IconButton label={`Remover ${file.name}`} tone="muted"
                      onClick={() => setAnexos(anexos.filter((_, position) => position !== index))}>
                      <Trash2 size={15} aria-hidden="true" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && <AlertMessage type="error">{error}</AlertMessage>}

          <p className="support-message-privacy"><ShieldCheck size={14} aria-hidden="true" />Evite incluir dados de pacientes no texto e nos prints.</p>
          </div>

          <footer className="support-message-actions">
            <Button type="button" onClick={close} disabled={sending}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={sending} aria-busy={sending}>
              <Send size={16} aria-hidden="true" />{sending ? 'Enviando…' : 'Enviar mensagem'}
            </Button>
          </footer>
        </form>
      )}
    </Modal>,
    document.body,
  );
}
