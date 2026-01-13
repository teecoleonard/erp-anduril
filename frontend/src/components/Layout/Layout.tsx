import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import backupService from '../../services/backup.service';
import { notificationService } from '../../services/notification.service';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
}

export const Layout = ({ children }: LayoutProps) => {
  const location = useLocation();
  const [isBackingUp, setIsBackingUp] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const handleBackup = async () => {
    setIsBackingUp(true);
    try {
      const result = await backupService.realizarBackupManual();
      const filename = result.data?.nome || result.filename || 'database.sqlite';
      notificationService.success(
        'Backup criado com sucesso!',
        `Arquivo: ${filename}`
      );
    } catch (error: any) {
      notificationService.error(
        'Erro ao criar backup',
        error.message || 'Tente novamente'
      );
    } finally {
      setIsBackingUp(false);
    }
  };

  return (
    <div className="layout">
      <nav className="layout-nav">
        <div className="layout-nav-header">
          <h1>ERP Anduril</h1>
        </div>
        <ul className="layout-nav-menu">
          <li>
            <Link
              to="/"
              className={isActive('/') ? 'active' : ''}
            >
              Dashboard
            </Link>
          </li>
          <li>
            <Link
              to="/clientes"
              className={isActive('/clientes') ? 'active' : ''}
            >
              Clientes
            </Link>
          </li>
          <li>
            <Link
              to="/terrenos"
              className={isActive('/terrenos') ? 'active' : ''}
            >
              Terrenos
            </Link>
          </li>
          <li>
            <Link
              to="/contratos"
              className={isActive('/contratos') ? 'active' : ''}
            >
              Contratos
            </Link>
          </li>
          <li>
            <Link
              to="/boletos"
              className={isActive('/boletos') ? 'active' : ''}
            >
              Boletos
            </Link>
          </li>
          <li>
            <Link
              to="/cnab"
              className={isActive('/cnab') ? 'active' : ''}
            >
              CNAB
            </Link>
          </li>
          <li>
            <Link
              to="/empresa"
              className={isActive('/empresa') ? 'active' : ''}
            >
              Empresa
            </Link>
          </li>
        </ul>
        <div className="layout-nav-admin">
          <Link
            to="/admin"
            className={`admin-link ${isActive('/admin') ? 'active' : ''}`}
            title="Painel de Administração"
          >
            🔧 Admin
          </Link>
        </div>
        <div className="layout-nav-footer">
          <button
            className="backup-button"
            onClick={handleBackup}
            disabled={isBackingUp}
            title="Fazer backup agora"
          >
            {isBackingUp ? '⏳ Fazendo backup...' : '💾 Backup'}
          </button>
        </div>
      </nav>
      <main className="layout-main">
        {children}
      </main>
    </div>
  );
};

