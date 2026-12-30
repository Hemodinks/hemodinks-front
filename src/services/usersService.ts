import type { ChangePasswordPayload, User, UserArquivo, UserListQuery, UserListResult, UserPayload } from '../types';
import { del, get, getBlob, post, put, upload } from './api';
import { buildListQueryParams } from './queryParams';
import { withUsageSignal } from './usageSignal';

export function getUsers(token: string, query?: UserListQuery) {
  return get<UserListResult<User>>('/api/users/', token, {
    params: buildListQueryParams(query),
  });
}

export function getUser(id: number, token: string) {
  return get<User>(`/api/users/${id}`, token);
}

export function getUserProfilePhoto(id: number, token: string) {
  return getBlob(`/api/users/${id}/foto-perfil`, token);
}

export function createUser(payload: UserPayload, token: string) {
  return withUsageSignal(post<User>('/api/users/', payload, token), 'acao:salvar-usuario');
}

export function updateUser(id: number, payload: UserPayload, token: string) {
  return withUsageSignal(put<User>(`/api/users/${id}`, payload, token), 'acao:salvar-usuario');
}

export function deleteUser(id: number, token: string) {
  return del<void>(`/api/users/${id}`, token);
}

export function uploadUserArquivo(id: number, file: File, token: string) {
  const body = new FormData();
  body.append('file', file);
  return upload<UserArquivo>(`/api/users/${id}/arquivos`, body, token);
}

export function deleteUserArquivo(id: number, arquivoId: number, token: string) {
  return del<void>(`/api/users/${id}/arquivos/${arquivoId}`, token);
}

export function downloadUserArquivo(id: number, arquivoId: number, token: string) {
  return getBlob(`/api/users/${id}/arquivos/${arquivoId}/download`, token);
}

export function changePassword(id: number, payload: ChangePasswordPayload, token: string) {
  return put<{ id: number; precisaTrocarSenha: boolean; message: string }>(`/api/users/${id}/password`, payload, token);
}

export type TemporaryPasswordResponse = { id: number; senhaTemporaria: string; expiresAtUtc: string; message: string };

export function generateTemporaryPassword(id: number, token: string) {
  return put<TemporaryPasswordResponse>(`/api/users/${id}/password/reset`, {}, token);
}

export function completeTemporaryPassword(novaSenha: string, confirmacao: string, token: string) {
  return post<{ message: string }>('/api/users/password/temporary/complete', { novaSenha, confirmacao }, token);
}
