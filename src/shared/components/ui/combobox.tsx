import { type InputHTMLAttributes, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { classNames as cx } from './classNames';
import { MAX_NAME_LENGTH } from '../../utils/formatterConstants';
import { normalizeComboboxText } from './comboboxText';

type ComboboxFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'children'> & {
  label: string;
  value: string;
  options: string[];
  onValueChange: (value: string) => void;
  noOptionsLabel?: string;
};

export function ComboboxField({
  label,
  value,
  options,
  onValueChange,
  className,
  disabled = false,
  placeholder,
  noOptionsLabel = 'Nenhuma opcao encontrada.',
  ...props
}: ComboboxFieldProps) {
  const fieldId = useId();
  const listboxId = `${fieldId}-listbox`;
  const fieldRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const uniqueOptions = [...new Set(
    options
      .map((option) => option.trim())
      .filter(Boolean),
  )].sort((left, right) => left.localeCompare(right, 'pt-BR', { sensitivity: 'base' }));
  const normalizedValue = normalizeComboboxText(value.trim());
  const filteredOptions = normalizedValue
    ? uniqueOptions.filter((option) => normalizeComboboxText(option).includes(normalizedValue))
    : uniqueOptions;
  const activeOptionId = isOpen && !disabled && activeIndex >= 0 && activeIndex < filteredOptions.length
    ? `${listboxId}-option-${activeIndex}` : undefined;

  useEffect(() => {
    if (activeOptionId) {
      document.getElementById(activeOptionId)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }, [activeOptionId]);

  const selectOption = (option: string) => {
    onValueChange(option);
    inputRef.current?.focus();
    setActiveIndex(-1);
    setIsOpen(false);
  };

  return (
    <div
      ref={fieldRef}
      className={cx('combobox-field', className)}
      onBlur={(event) => {
        const nextTarget = event.relatedTarget;

        if (nextTarget instanceof Node && fieldRef.current?.contains(nextTarget)) {
          return;
        }

        setIsOpen(false);
        setActiveIndex(-1);
      }}
    >
      <label htmlFor={fieldId}>{label}</label>
      <div className="combobox-control">
        <input
          maxLength={MAX_NAME_LENGTH}
          {...props}
          id={fieldId}
          ref={inputRef}
          type="text"
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          autoComplete="off"
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={isOpen}
          aria-activedescendant={activeOptionId}
          aria-haspopup="listbox"
          role="combobox"
          className="combobox-input"
          onFocus={() => {
            if (!disabled) {
              setIsOpen(true);
            }
          }}
          onChange={(event) => {
            onValueChange(event.target.value);
            setIsOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={(event) => {
            if (disabled) {
              return;
            }

            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setIsOpen(true);
              setActiveIndex((current) => {
                if (!filteredOptions.length) {
                  return -1;
                }

                return current < filteredOptions.length - 1 ? current + 1 : 0;
              });
              return;
            }

            if (event.key === 'ArrowUp') {
              event.preventDefault();
              setIsOpen(true);
              setActiveIndex((current) => {
                if (!filteredOptions.length) {
                  return -1;
                }

                return current > 0 ? current - 1 : filteredOptions.length - 1;
              });
              return;
            }

            if (event.key === 'Enter' && isOpen && activeIndex >= 0 && filteredOptions[activeIndex]) {
              event.preventDefault();
              selectOption(filteredOptions[activeIndex]);
              return;
            }

            if (event.key === 'Escape') {
              setIsOpen(false);
              setActiveIndex(-1);
            }
          }}
        />

        <button
          type="button"
          className="combobox-toggle"
          aria-label={`Abrir opcoes de ${label.toLowerCase()}`}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (disabled) {
              return;
            }

            setIsOpen((current) => !current);
            inputRef.current?.focus();
          }}
        >
          <ChevronDown size={16} />
        </button>

        {isOpen && !disabled && (
          <div className="combobox-listbox" id={listboxId} role="listbox">
            {filteredOptions.length ? (
              filteredOptions.map((option, index) => (
                <button
                  key={option}
                  id={`${listboxId}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={activeIndex === index}
                  className={cx('combobox-option', activeIndex === index && 'is-active')}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                  onMouseMove={() => setActiveIndex(index)}
                >
                  {option}
                </button>
              ))
            ) : (
              <div className="combobox-empty">{noOptionsLabel}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
