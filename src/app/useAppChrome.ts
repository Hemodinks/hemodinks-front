import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DEFAULT_SYSTEM_SETTINGS,
  getDashboardNotifications,
  getDashboardSummary,
  getPlatformNotifications,
  getSystemSettings,
  markAgendaNotificationsAsRead,
  markPlatformNotificationsAsRead,
} from '../services';
import type { PlatformNotification } from '../services';
import { ApiError } from '../services/api';
import { queryClient } from '../queryClient';
import { queryKeys } from '../shared/queryKeys';
import { getErrorMessage } from '../shared/utils/formatters';
import type { AuthSession, DashboardNotification } from '../types';
import { SUPER_ADMIN_PROFILE_ID } from '../shared/utils/formatterConstants';

const DASHBOARD_CACHE_TIME_MS = 30 * 1000;
const NOTIFICATIONS_CACHE_TIME_MS = 15 * 1000;

// Avisos da plataforma (ex.: mensagens enviadas ao suporte) no mesmo formato da central de notificações.
function toDashboardNotification(item: PlatformNotification): DashboardNotification {
  return {
    id: item.id,
    tipo: 'SuportePlataforma',
    titulo: item.titulo,
    mensagem: item.resumo,
    pacienteId: 0,
    nomePaciente: '',
    autor: item.clinicaNome ?? null,
    data: item.dataCadastro,
    dataLeitura: item.lidaEm ?? null,
  };
}

function isForbiddenError(error: unknown) {
  return error instanceof ApiError ? error.status === 403 : error instanceof Error && /\b403\b|forbidden/i.test(error.message);
}

type UseAppChromeOptions = {
  session: AuthSession | null;
};

export function useAppChrome({ session }: UseAppChromeOptions) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const sessionReady = Boolean(session && !session.user.precisaTrocarSenha);
  const dashboardSummaryQuery = useQuery({
    queryKey: queryKeys.dashboardSummary(session?.token ?? ''),
    queryFn: () => getDashboardSummary(session?.token ?? ''),
    enabled: sessionReady,
    staleTime: DASHBOARD_CACHE_TIME_MS,
  });
  const notificationsQuery = useQuery({
    queryKey: queryKeys.dashboardNotifications(session?.token ?? ''),
    queryFn: () => getDashboardNotifications(session?.token ?? ''),
    enabled: Boolean(session && notificationsOpen),
    staleTime: NOTIFICATIONS_CACHE_TIME_MS,
  });
  // Só o SuperAdmin recebe avisos da plataforma; para os demais perfis a consulta nem é feita.
  const isSuperAdmin = session?.user.perfilId === SUPER_ADMIN_PROFILE_ID;
  const platformNotificationsQuery = useQuery({
    queryKey: queryKeys.platformNotifications(session?.token ?? ''),
    queryFn: () => getPlatformNotifications(session?.token ?? ''),
    enabled: sessionReady && isSuperAdmin,
    staleTime: DASHBOARD_CACHE_TIME_MS,
  });
  const systemSettingsQuery = useQuery({
    queryKey: queryKeys.systemSettings(session?.token ?? ''),
    queryFn: () => getSystemSettings(session?.token),
    enabled: Boolean(session),
    staleTime: 5 * 60 * 1000,
  });

  const systemSettings = systemSettingsQuery.data ?? DEFAULT_SYSTEM_SETTINGS;
  const companyName = systemSettings.nomeEmpresa?.trim() || DEFAULT_SYSTEM_SETTINGS.nomeEmpresa;
  const systemSettingsError = systemSettingsQuery.error ? getErrorMessage(systemSettingsQuery.error) : '';

  // Read directly from the session-keyed query: never retain a previous clinic's copy.
  const dashboardSummary = sessionReady ? dashboardSummaryQuery.data ?? null : null;
  const dashboardLoading = sessionReady && dashboardSummaryQuery.isPending;
  const dashboardError = dashboardSummaryQuery.error && !isForbiddenError(dashboardSummaryQuery.error)
    ? 'Não foi possível carregar os indicadores da clínica. Tente novamente mais tarde.' : '';
  const platformNotifications = session && isSuperAdmin ? platformNotificationsQuery.data?.itens ?? [] : [];
  const unreadPlatformNotificationCount = session && isSuperAdmin ? platformNotificationsQuery.data?.naoLidas ?? 0 : 0;
  const notifications = session
    ? [...platformNotifications.map(toDashboardNotification), ...(notificationsQuery.data ?? [])]
    : [];
  const notificationsLoading = notificationsQuery.isFetching;
  const notificationsError = notificationsQuery.error
    ? 'Não foi possível carregar as notificações. Tente novamente mais tarde.' : '';

  const loadDashboardSummary = async (token = session?.token, forceRefresh = false) => {
    if (!token) {
      return;
    }

    if (forceRefresh) {
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboardSummary(token), refetchType: 'none' });
    }
    await queryClient.fetchQuery({
      queryKey: queryKeys.dashboardSummary(token),
      queryFn: () => getDashboardSummary(token),
      staleTime: DASHBOARD_CACHE_TIME_MS,
    });
  };

  const handleToggleNotifications = async () => {
    if (!session) {
      return;
    }

    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);

    if (!nextOpen) {
      return;
    }

    if (isSuperAdmin) {
      try {
        await markPlatformNotificationsAsRead(session.token);
        await queryClient.invalidateQueries({ queryKey: queryKeys.platformNotifications(session.token) });
      } catch {
        // Igual à agenda: falha ao marcar como lida não impede abrir a central.
      }
    }

    try {
      await markAgendaNotificationsAsRead(session.token);
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboardNotifications(session.token) });
      await loadDashboardSummary(session.token, true);
    } catch {
      // A failed acknowledgement must not prevent reading the notification center.
    }
  };

  const resetAppChrome = () => {
    setNotificationsOpen(false);
  };

  return {
    dashboardSummary,
    dashboardLoading,
    dashboardError,
    notificationsOpen,
    setNotificationsOpen,
    notifications,
    unreadPlatformNotificationCount,
    notificationsLoading,
    notificationsError,
    systemSettings,
    companyName,
    systemSettingsQuery,
    systemSettingsError,
    loadDashboardSummary,
    handleToggleNotifications,
    resetAppChrome,
  };
}

export type AppChromeState = ReturnType<typeof useAppChrome>;
