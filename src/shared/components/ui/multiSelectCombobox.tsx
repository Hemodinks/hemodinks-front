import { type InputHTMLAttributes, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { classNames as cx } from './classNames';
import { MAX_NAME_LENGTH } from '../../utils/formatterConstants';
import { normalizeComboboxText } from './comboboxText';

export type MultiSelectOption = {
  value: string;
  label: string;
};

type MultiSelectComboboxFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'children'> & {
  label: string;
  values: string[];
  options: MultiSelectOption[];
  onValuesChange: (values: string[]) => void;
  allOptionLabel?: string;
  noOptionsLabel?: string;
};

export function MultiSelectComboboxField({
  label,
  values,
  options,
  onValuesChange,
  allOptionLabel = 'Todos',
  noOptionsLabel = 'Nenhuma opção encontrada.',
  className,
  disabled = false,
  placeholder,
  ...props
}: MultiSelectComboboxFieldProps) {
  const fieldId = useId();
  const listboxId = `${fieldId}-listbox`;
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const selectedValues = new Set(values);
  const uniqueOptions = options.filter((option, index, list) => (
    option.value && list.findIndex((candidate) => candidate.value === option.value) === index
  ));
  const normalizedQuery = normalizeComboboxText(query.trim());
  const filteredOptions = normalizedQuery
    ? uniqueOptions.filter((option) => normalizeComboboxText(option.label).includes(normalizedQuery))
    : uniqueOptions;
  const activeOptionId = isOpen && !disabled && activeIndex >= 0 && activeIndex <= filteredOptions.length
    ? `${listboxId}-option-${activeIndex}` : undefined;

  useEffect(() => {
    if (activeOptionId) {
      document.getElementById(activeOptionId)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeOptionId]);

  const toggleValue = (value: string) => {
    onValuesChange(selectedValues.has(value)
      ? values.filter((selected) => selected !== value)
      : [...values, value]);
    setQuery('');
    setActiveIndex(-1);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  return (
    <div
      ref={fieldRef}
      className={cx('multi-combobox-field', className)}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;
        if (!(nextTarget instanceof Node) || !fieldRef.current?.contains(nextTarget)) {
          setIsOpen(false);
          setQuery('');
          setActiveIndex(-1);
        }
      }}
    >
      <label htmlFor={fieldId}>{label}</label>
      {/* Atalho de mouse: clicar na área foca o campo; pelo teclado o próprio <input> recebe o foco. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div className="multi-combobox-control" onClick={() => inputRef.current?.focus()}>
        {values.map((value) => {
          const option = uniqueOptions.find((candidate) => candidate.value === value);
          return option ? (
            <span className="multi-combobox-chip" key={value}>
              {option.label}
              <button
                type="button"
                aria-label={`Remover ${option.label}`}
                disabled={disabled}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  event.stopPropagation();
                  toggleValue(value);
                }}
              >
                <X size={13} />
              </button>
            </span>
          ) : null;
        })}
        <input
          maxLength={MAX_NAME_LENGTH}
          {...props}
          id={fieldId}
          ref={inputRef}
          type="text"
          value={query}
          disabled={disabled}
          placeholder={values.length ? 'Digite para adicionar...' : (placeholder ?? allOptionLabel)}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={isOpen}
          aria-activedescendant={activeOptionId}
          aria-haspopup="listbox"
          onFocus={() => !disabled && setIsOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={(event) => {
            if (disabled) return;

            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setIsOpen(true);
              setActiveIndex((current) => current < filteredOptions.length ? current + 1 : 0);
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setIsOpen(true);
              setActiveIndex((current) => current > 0 ? current - 1 : filteredOptions.length);
            } else if (event.key === 'Escape') {
              setIsOpen(false);
              setQuery('');
              setActiveIndex(-1);
            } else if (event.key === 'Backspace' && !query && values.length) {
              onValuesChange(values.slice(0, -1));
            } else if (event.key === 'Enter' && isOpen && activeIndex >= 0 && activeIndex <= filteredOptions.length) {
              event.preventDefault();
              if (activeIndex === 0) {
                onValuesChange([]);
                setQuery('');
                setActiveIndex(-1);
              } else {
                toggleValue(filteredOptions[activeIndex - 1].value);
              }
            } else if (event.key === 'Enter' && filteredOptions.length === 1) {
              event.preventDefault();
              toggleValue(filteredOptions[0].value);
            }
          }}
        />
        <button
          type="button"
          className="multi-combobox-toggle"
          aria-label={`${isOpen ? 'Fechar' : 'Abrir'} opções de ${label.toLowerCase()}`}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation();
            setIsOpen((current) => !current);
            setActiveIndex(-1);
            inputRef.current?.focus();
          }}
        >
          {isOpen ? <X size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>
      {isOpen && !disabled && (
        <div className="multi-combobox-listbox" id={listboxId} role="listbox" aria-multiselectable="true">
          <button
            type="button"
            id={`${listboxId}-option-0`}
            className={cx('multi-combobox-option', values.length === 0 && 'is-selected', activeIndex === 0 && 'is-active')}
            role="option"
            aria-selected={values.length === 0}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onValuesChange([]);
              setQuery('');
              setActiveIndex(-1);
            }}
          >
            <span>{allOptionLabel}</span>
            {values.length === 0 && <Check size={16} />}
          </button>
          {filteredOptions.map((option, index) => (
            <button
              type="button"
              className={cx('multi-combobox-option', selectedValues.has(option.value) && 'is-selected', activeIndex === index + 1 && 'is-active')}
              key={option.value}
              id={`${listboxId}-option-${index + 1}`}
              role="option"
              aria-selected={selectedValues.has(option.value)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => toggleValue(option.value)}
            >
              <span>{option.label}</span>
              {selectedValues.has(option.value) && <Check size={16} />}
            </button>
          ))}
          {!filteredOptions.length && <div className="combobox-empty">{noOptionsLabel}</div>}
        </div>
      )}
    </div>
  );
}
