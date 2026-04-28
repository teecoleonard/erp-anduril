import { useEffect, useState } from 'react';

const DEV_MODE_STORAGE_KEY = 'erp-dev-mode-enabled';
const DEV_MODE_EVENT = 'erp-dev-mode-changed';

const readDevMode = (): boolean => {
  try {
    return localStorage.getItem(DEV_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

const writeDevMode = (enabled: boolean) => {
  try {
    localStorage.setItem(DEV_MODE_STORAGE_KEY, String(enabled));
    window.dispatchEvent(
      new CustomEvent(DEV_MODE_EVENT, {
        detail: { enabled },
      }),
    );
  } catch {
    // Ignora falha de persistência para não bloquear a UI.
  }
};

export const useDevMode = () => {
  const [isDevModeEnabled, setIsDevModeEnabled] = useState<boolean>(readDevMode);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === DEV_MODE_STORAGE_KEY) {
        setIsDevModeEnabled(event.newValue === 'true');
      }
    };

    const handleDevModeChanged = (event: Event) => {
      const customEvent = event as CustomEvent<{ enabled?: boolean }>;
      if (typeof customEvent.detail?.enabled === 'boolean') {
        setIsDevModeEnabled(customEvent.detail.enabled);
      } else {
        setIsDevModeEnabled(readDevMode());
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(DEV_MODE_EVENT, handleDevModeChanged as EventListener);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(DEV_MODE_EVENT, handleDevModeChanged as EventListener);
    };
  }, []);

  const setDevModeEnabled = (enabled: boolean) => {
    setIsDevModeEnabled(enabled);
    writeDevMode(enabled);
  };

  return {
    isDevModeEnabled,
    setDevModeEnabled,
  };
};

