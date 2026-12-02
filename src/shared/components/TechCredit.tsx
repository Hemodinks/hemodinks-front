import { useId } from 'react';

// Crédito da GM Tech Solutions (desenvolvedora do HemoDinks) no rodapé das telas de acesso. O monograma "GM" vem
// da logomarca oficial; o nome fica em texto para acompanhar o tema claro/escuro.
export function TechCredit() {
  const gradientId = useId();
  return (
    <p className="tech-credit">
      <span>Desenvolvido por</span>
      <svg className="tech-credit-mark" viewBox="-6 2 190 178" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#098CFF" />
            <stop offset=".52" stopColor="#3167F5" />
            <stop offset="1" stopColor="#7C24F4" />
          </linearGradient>
        </defs>
        <g fill="none" stroke={`url(#${gradientId})`} strokeWidth="25" strokeLinecap="square" strokeLinejoin="miter">
          <path d="M112 15H62C28 15 8 40 8 83s20 83 54 83h50V92H68" />
          <path d="M80 166V76l45 42 45-42v90" />
        </g>
      </svg>
      <strong>GM Tech Solutions</strong>
    </p>
  );
}
