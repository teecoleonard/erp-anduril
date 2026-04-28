import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaCog } from 'react-icons/fa';
import logoPlaceholder from '../../assets/logo.svg';
import { useDevMode } from '../../hooks/useDevMode';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
}

export const Layout = ({ children }: LayoutProps) => {
  const location = useLocation();
  const { isDevModeEnabled } = useDevMode();

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="layout">
      <nav className="layout-nav" data-testid="main-nav">
        <div className="layout-nav-container">
          <div className="layout-nav-header">
            <img src={logoPlaceholder} alt="ERP Anduril Logo" className="layout-logo" />
            <h1>ERP Anduril</h1>
          </div>
          <ul className="layout-nav-menu">
            <li>
              <Link
                to="/"
                className={isActive('/') ? 'active' : ''}
                data-testid="nav-dashboard"
              >
                Dashboard
              </Link>
            </li>
            <li>
              <Link
                to="/clientes"
                className={isActive('/clientes') ? 'active' : ''}
                data-testid="nav-clientes"
              >
                Clientes
              </Link>
            </li>
            <li>
              <Link
                to="/terrenos"
                className={isActive('/terrenos') ? 'active' : ''}
                data-testid="nav-terrenos"
              >
                Terrenos
              </Link>
            </li>
            <li>
              <Link
                to="/contratos"
                className={isActive('/contratos') ? 'active' : ''}
                data-testid="nav-contratos"
              >
                Contratos
              </Link>
            </li>
            <li>
              <Link
                to="/boletos"
                className={isActive('/boletos') ? 'active' : ''}
                data-testid="nav-boletos"
              >
                Boletos
              </Link>
            </li>
            <li>
              <Link
                to="/cnab"
                className={isActive('/cnab') ? 'active' : ''}
                data-testid="nav-cnab"
              >
                CNAB
              </Link>
            </li>
            <li>
              <Link
                to="/empresa"
                className={isActive('/empresa') ? 'active' : ''}
                data-testid="nav-empresa"
              >
                Empresa
              </Link>
            </li>
            {isDevModeEnabled && (
              <li>
                <Link
                  to="/modo-dev"
                  className={isActive('/modo-dev') ? 'active' : ''}
                  data-testid="nav-modo-dev"
                >
                  Modo Dev
                </Link>
              </li>
            )}
          </ul>
          <div className="layout-nav-admin">
            <Link
              to="/admin"
              className={`admin-link ${isActive('/admin') ? 'active' : ''}`}
              title="Painel de Administração"
              data-testid="nav-admin"
            >
              <FaCog size={24} />
            </Link>
          </div>
        </div>
      </nav>
      <main className="layout-main">
        {children}
      </main>
    </div>
  );
};

