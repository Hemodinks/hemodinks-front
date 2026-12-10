import { useState } from 'react';
import { createPortal } from 'react-dom';
import { KeyRound } from 'lucide-react';
import type { User } from '../../types';
import { IconButton } from '../../shared/components/ui';
import { formatPersonName, SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatters';
import { TemporaryPasswordDialog } from './TemporaryPasswordDialog';

type Props = { user: User; token: string; canManage: boolean; isSuperAdmin: boolean };

// Só usuários ativos; SuperAdministrador só recebe senha temporária de outro SuperAdministrador (a API valida de novo).
export function canGenerateTemporaryPassword(user: User, canManage: boolean, isSuperAdmin: boolean) {
  return canManage && user.ativo && (isSuperAdmin || user.perfilId !== SUPER_ADMIN_PROFILE_ID);
}

export function TemporaryPasswordAction({ user, token, canManage, isSuperAdmin }: Props) {
  const [open, setOpen] = useState(false);
  if (!canGenerateTemporaryPassword(user, canManage, isSuperAdmin)) return null;
  return <>
    <IconButton label={`Gerar senha temporária para ${formatPersonName(user.nome)}`} title="Gerar senha temporária" onClick={() => setOpen(true)}>
      <KeyRound size={17} />
    </IconButton>
    {open && createPortal(<TemporaryPasswordDialog key={user.id} user={user} token={token} onClose={() => setOpen(false)} />, document.body)}
  </>;
}
