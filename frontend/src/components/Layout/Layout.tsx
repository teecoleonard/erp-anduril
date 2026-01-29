import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaCog } from 'react-icons/fa';
import logoPlaceholder from '../../assets/logo.svg';
import './Layout.css';

interface LayoutProps {
  children: ReactNode;
}

export const Layout = ({ children }: LayoutProps) => {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="layout">
      <nav className="layout-nav">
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

