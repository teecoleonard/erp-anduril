import { useEffect, useState } from 'react';
import { notificationService, Notification } from '../services/notification.service';

/**
 * Hook para usar o serviço de notificação
 * 
 * Retorna:
 * - notifications: array de notificações ativas
 * - success, error, warning, info: funções para criar notificações
 * - dismiss: função para remover notificação por ID
 * - dismissAll: função para remover todas as notificações
 */
export const useNotification = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    // Subscribe para atualizações de notificações
    const unsubscribe = notificationService.subscribe(() => {
      setNotifications(notificationService.getAll());
    });

    // Sincronizar estado inicial
    setNotifications(notificationService.getAll());

    return () => {
      unsubscribe();
    };
  }, []);

  const handleDismiss = (id: string) => {
    notificationService.dismiss(id);
    setNotifications(notificationService.getAll());
  };

  const handleDismissAll = () => {
    notificationService.dismissAll();
    setNotifications(notificationService.getAll());
  };

  return {
    notifications,
    success: notificationService.success.bind(notificationService),
    error: notificationService.error.bind(notificationService),
    warning: notificationService.warning.bind(notificationService),
    info: notificationService.info.bind(notificationService),
    dismiss: handleDismiss,
    dismissAll: handleDismissAll,
  };
};

