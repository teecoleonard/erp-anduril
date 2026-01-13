import React from 'react';
import { useNotification } from '../../hooks/useNotification';
import { Notification } from '../../services/notification.service';
import './Toast.css';

/**
 * Componente Toast para exibir notificações
 * 
 * Deve ser renderizado uma vez na raiz da aplicação (ex: App.tsx)
 * Exemplo: <Toast />
 */
export const Toast: React.FC = () => {
  const { notifications, dismiss } = useNotification();

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="toast-container">
      {notifications.map((notification) => (
        <ToastItem key={notification.id} notification={notification} onDismiss={() => dismiss(notification.id)} />
      ))}
    </div>
  );
};

interface ToastItemProps {
  notification: Notification;
  onDismiss: () => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ notification, onDismiss }) => {
  React.useEffect(() => {
    if (notification.duration && notification.duration > 0) {
      const timer = setTimeout(onDismiss, notification.duration);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [notification.duration, onDismiss]);

  const getIcon = () => {
    switch (notification.type) {
      case 'success':
        return '✓';
      case 'error':
        return '✕';
      case 'warning':
        return '⚠';
      case 'info':
        return 'ⓘ';
      default:
        return '';
    }
  };

  return (
    <div className={`toast toast-${notification.type}`} role="alert">
      <div className="toast-content">
        <div className="toast-icon">{getIcon()}</div>
        <div className="toast-message">
          <div className="toast-title">{notification.title}</div>
          {notification.message && <div className="toast-description">{notification.message}</div>}
        </div>
      </div>
      <button className="toast-close" onClick={onDismiss} aria-label="Close notification">
        ✕
      </button>
    </div>
  );
};
