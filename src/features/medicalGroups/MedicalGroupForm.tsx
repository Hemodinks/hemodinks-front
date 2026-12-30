import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { ChevronLeft, Plus, Save, X } from 'lucide-react';
import type { MedicalGroupFormData, MedicalUserOption } from '../../types';
import { AlertMessage, Button, CheckboxField, FormPanel, TextField } from '../../shared/components/ui';
import { formatPersonName, MAX_NAME_LENGTH } from '../../shared/utils/formatters';
import { focusFirstInvalidFormField } from '../../shared/utils/focusInvalidFormField';
import { pluralize } from '../../shared/utils/pluralize';

type MedicalGroupFormProps = {
  editingGroupId: number | null;
  formData: MedicalGroupFormData;
  formError: string;
  formLoading: boolean;
  availableMedicalUsers: MedicalUserOption[];
  setFormData: Dispatch<SetStateAction<MedicalGroupFormData>>;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Nome e situação numa linha; médicos na largura toda, em lista compacta com busca, "Selecionar todos" e os escolhidos
// como etiquetas removíveis; ações numa barra fixa no rodapé (antes só um "×" no topo e o botão na largura toda).
export function MedicalGroupForm({
  editingGroupId, formData, formError, formLoading, availableMedicalUsers, setFormData, onClose, onSubmit,
}: MedicalGroupFormProps) {
  const [search, setSearch] = useState('');
  // Já escolhidos ao abrir vêm primeiro; a ordem não muda ao marcar (senão a linha "pularia" sob o dedo).
  // Na edição os dados chegam depois de montar: a ordem é refeita uma vez, quando o grupo carrega.
  const orderKey = `${editingGroupId ?? 'novo'}:${editingGroupId && (formData.nome || formData.medicoUserIds.length) ? 'carregado' : '-'}`;
  const [order, setOrder] = useState(() => ({ key: orderKey, ids: new Set(formData.medicoUserIds) }));
  if (order.key !== orderKey) setOrder({ key: orderKey, ids: new Set(formData.medicoUserIds) });
  const initiallySelected = order.ids;
  const selected = formData.medicoUserIds;
  const selectedUsers = selected.map((id) => availableMedicalUsers.find((user) => user.id === id)).filter((user): user is MedicalUserOption => Boolean(user));
  const term = normalize(search.trim());
  const visibleUsers = [...(term
    ? availableMedicalUsers.filter((user) => normalize(`${user.nome} ${user.email}`).includes(term))
    : availableMedicalUsers)].sort((a, b) => Number(initiallySelected.has(b.id)) - Number(initiallySelected.has(a.id)));
  const visibleIds = visibleUsers.map((user) => user.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));

  const toggleMember = (userId: number) => setFormData((current) => ({
    ...current,
    medicoUserIds: current.medicoUserIds.includes(userId)
      ? current.medicoUserIds.filter((currentUserId) => currentUserId !== userId)
      : [...current.medicoUserIds, userId],
  }));
  const toggleVisible = () => setFormData((current) => ({
    ...current,
    medicoUserIds: allVisibleSelected
      ? current.medicoUserIds.filter((id) => !visibleIds.includes(id))
      : [...current.medicoUserIds, ...visibleIds.filter((id) => !current.medicoUserIds.includes(id))],
  }));

  return (
    <FormPanel className="module-form-panel medical-group-form-panel">
      <div className="panel-title">
        <div>
          <span className="eyebrow">{editingGroupId ? 'Edição' : 'Cadastro'}</span>
          <h2>{editingGroupId ? 'Editar grupo médico' : 'Novo grupo médico'}</h2>
        </div>
        {/* Celular: só "‹ Voltar" (o nome acessível continua "Voltar para a lista"). */}
        <Button type="button" variant="ghost" className="medical-group-back" onClick={onClose} disabled={formLoading} aria-label="Voltar para a lista">
          <ChevronLeft size={17} />Voltar<span className="medical-group-back-suffix"> para a lista</span>
        </Button>
      </div>

      <form className="stack medical-group-form" data-tour="medical-groups-form" onSubmit={onSubmit} onInvalid={focusFirstInvalidFormField}>
        <fieldset className="form-fieldset medical-group-fieldset" disabled={formLoading}>
          <div className="medical-group-main-fields">
            <TextField
              label="Nome do grupo"
              type="text"
              value={formData.nome}
              onValueChange={(value) => setFormData((current) => ({ ...current, nome: value.slice(0, MAX_NAME_LENGTH) }))}
              maxLength={MAX_NAME_LENGTH}
              required
            />
            <div className="medical-group-switch">
              <CheckboxField
                className="medical-group-switch-input"
                label="Grupo ativo"
                checked={formData.ativo}
                aria-describedby="medical-group-active-hint"
                onCheckedChange={(checked) => setFormData((current) => ({ ...current, ativo: checked }))}
              />
              <small id="medical-group-active-hint">Grupos inativos não aparecem como destinatários na agenda.</small>
            </div>
          </div>

          <section className="medical-group-members-field" data-tour="medical-groups-members" aria-labelledby="medical-group-members-title">
            <div className="medical-group-members-header">
              <span id="medical-group-members-title" className="field-label">Médicos do grupo</span>
              <span className="medical-group-members-count" role="status">
                {selected.length ? pluralize(selected.length, 'médico selecionado', 'médicos selecionados') : 'Selecione ao menos um médico'}
              </span>
            </div>

            {selectedUsers.length > 0 && <ul className="medical-group-chips" aria-label="Médicos selecionados">
              {selectedUsers.map((user) => <li key={user.id}>
                <span>{formatPersonName(user.nome)}</span>
                <button type="button" aria-label={`Remover ${formatPersonName(user.nome)} do grupo`} onClick={() => toggleMember(user.id)}>
                  <X size={13} aria-hidden="true" />
                </button>
              </li>)}
            </ul>}

            {availableMedicalUsers.length ? <>
              <div className="medical-group-members-tools">
                <TextField label="Buscar médico" type="search" placeholder="Nome ou e-mail" maxLength={100}
                  value={search} onValueChange={setSearch} />
                {visibleIds.length > 0 && <Button type="button" variant="ghost" className="medical-group-select-all" onClick={toggleVisible}>
                  {allVisibleSelected ? 'Desmarcar todos' : term ? 'Selecionar os encontrados' : 'Selecionar todos'}
                </Button>}
              </div>
              {visibleUsers.length ? (
                <div className="medical-group-members-list" role="group" aria-label="Médicos disponíveis">
                  {visibleUsers.map((user) => (
                    <label key={user.id} className={`medical-group-member-row ${selected.includes(user.id) ? 'selected' : ''}`}>
                      <input type="checkbox" checked={selected.includes(user.id)} onChange={() => toggleMember(user.id)} />
                      <span className="medical-group-member-name">{formatPersonName(user.nome)}</span>
                      <span className="medical-group-member-email" title={user.email}>{user.email}</span>
                    </label>
                  ))}
                </div>
              ) : <p className="file-hint">Nenhum médico encontrado para "{search.trim()}".</p>}
            </> : (
              <p className="file-hint">Nenhum médico cadastrado para vincular ao grupo.</p>
            )}
          </section>
        </fieldset>

        {formError && <AlertMessage type="error">{formError}</AlertMessage>}

        <div className="medical-group-actions" data-tour="medical-groups-save" role="group" aria-label="Ações do grupo médico">
          <Button type="button" variant="ghost" onClick={onClose} disabled={formLoading}>Cancelar</Button>
          <Button variant="primary" type="submit" disabled={formLoading}>
            {editingGroupId ? <Save size={18} /> : <Plus size={18} />}
            {formLoading ? 'Salvando...' : editingGroupId ? 'Salvar grupo médico' : 'Cadastrar grupo médico'}
          </Button>
        </div>
      </form>
    </FormPanel>
  );
}
