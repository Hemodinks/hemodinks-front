import { useReducer, useState, type KeyboardEvent } from 'react';
import { Calculator as CalculatorIcon, Check, Copy, X } from 'lucide-react';
import { copyText } from '../../shared/components/CopyValue';
import { calculatorReducer, initialCalculatorState } from './calculatorEngine';
import './calculator.css';

const buttons: { key: string; text?: string; label?: string; kind?: 'utility' | 'operator' | 'equals' }[] = [
  { key: 'clear', text: 'C', label: 'Limpar', kind: 'utility' },
  { key: 'backspace', text: '⌫', label: 'Apagar último dígito', kind: 'utility' },
  { key: '%', text: '%', label: 'Porcentagem', kind: 'operator' },
  { key: '/', text: '÷', label: 'Dividir', kind: 'operator' },
  { key: '7' }, { key: '8' }, { key: '9' }, { key: '*', text: '×', label: 'Multiplicar', kind: 'operator' },
  { key: '4' }, { key: '5' }, { key: '6' }, { key: '-', text: '−', label: 'Subtrair', kind: 'operator' },
  { key: '1' }, { key: '2' }, { key: '3' }, { key: '+', text: '+', label: 'Somar', kind: 'operator' },
  { key: 'sign', text: '±', label: 'Inverter sinal', kind: 'operator' },
  { key: '0' }, { key: ',', text: ',', label: 'Separador decimal' },
  { key: '=', text: '=', label: 'Igual', kind: 'equals' },
];

const OPERATOR_SYMBOL: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const toDisplay = (value: string) => value.replace('.', ',');

export function Calculator({ onClose }: { onClose?: () => void }) {
  const [state, dispatch] = useReducer(calculatorReducer, initialCalculatorState);
  const [copied, setCopied] = useState(false);
  const result = state.error ? 'Erro' : toDisplay(state.display);
  // Operação em andamento ("40 +"), para não perder o fio do cálculo.
  const pending = !state.error && state.operator && state.accumulator != null
    ? `${toDisplay(String(state.accumulator))} ${OPERATOR_SYMBOL[state.operator] ?? state.operator}` : '';

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.nativeEvent.isComposing) return;
    if (event.key === 'Enter' && event.target instanceof HTMLElement
      && event.target.closest('.calculator-close, .calculator-history-clear, .calculator-copy')) return;
    // Escape belongs to the surrounding dock, which restores focus on close.
    const key = event.key === 'Enter' ? '=' : event.key === 'Backspace' ? 'backspace' : event.key === 'Delete' ? 'clear' : event.key;
    if (!/^\d$/.test(key) && !['.', ',', '+', '-', '*', '/', '%', '=', 'backspace', 'clear'].includes(key)) return;
    event.preventDefault();
    event.stopPropagation();
    dispatch(key);
  }

  const copy = async () => {
    try {
      await copyText(result);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    // Atalhos de teclado da calculadora: os controles são <button> nativos; a seção só recebe o keydown delegado.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section className="calculator" aria-label="Calculadora" onKeyDown={handleKeyDown}>
      <div className="calculator-heading">
        <span className="tool-panel-badge" aria-hidden="true"><CalculatorIcon size={18} /></span>
        <h2>Calculadora</h2>
        {onClose && <button type="button" className="calculator-close" aria-label="Fechar painel da calculadora" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>}
      </div>
      <div className="calculator-display">
        <span className="calculator-expression" aria-hidden="true">{pending}</span>
        <output className="calculator-result" aria-label="Resultado da calculadora" aria-live="polite" aria-atomic="true">
          {result}
        </output>
        <button type="button" className="calculator-copy" onClick={() => void copy()} disabled={Boolean(state.error)}
          aria-label={copied ? 'Resultado copiado' : 'Copiar resultado'} title="Copiar resultado">
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          <span>{copied ? 'Copiado' : 'Copiar'}</span>
        </button>
      </div>
      {state.error && <p className="calculator-error" role="alert">{state.error}</p>}
      <div className="calculator-keys">
        {buttons.map(({ key, text, label, kind }) => (
          <button key={key} type="button" aria-label={label ?? key}
            className={`calculator-key calculator-key-${kind ?? 'number'}`}
            onClick={() => dispatch(key)}>{text ?? key}</button>
        ))}
      </div>
      <p className="calculator-hint">Funciona também pelo teclado. Operações na ordem digitada; até 12 dígitos, resultados arredondados.</p>
      <section className="calculator-history" aria-label="Histórico de operações">
        <div className="calculator-history-heading">
          <h3>Histórico</h3>
          {/* Sempre presente (desativado quando vazio): sumir ao limpar perderia o foco do teclado. */}
          <button type="button" className="calculator-history-clear" disabled={!state.history.length}
            onClick={() => dispatch('clearHistory')}>Limpar histórico</button>
        </div>
        {/* Lista com rolagem: focável para rolar pelo teclado (WCAG 2.1.1, axe scrollable-region-focusable). */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        {state.history.length ? <ol tabIndex={0} aria-label="Operações realizadas">
          {state.history.map((entry, index) => <li key={state.history.length - index}>
            <span>{entry.expression.replaceAll('.', ',')}</span>
            <strong>{toDisplay(entry.result)}</strong>
          </li>)}
        </ol> : <p>Nenhuma operação nesta utilização.</p>}
        <p>Histórico temporário, apagado ao fechar a calculadora.</p>
      </section>
    </section>
  );
}
