import { ReactNode, useEffect } from 'react';
import './Modal.css';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'small' | 'medium' | 'large';
  hasChanges?: boolean; // Indica se há mudanças não salvas no formulário
  onRequestClose?: () => void; // Função chamada ao tentar fechar (pode mostrar confirmação)
}

export const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  children, 
  size = 'medium',
  hasChanges = false,
  onRequestClose
}: ModalProps) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const handleClose = () => {
    if (hasChanges) {
      // Se há mudanças não salvas, tenta usar o handler de confirmação
      if (onRequestClose) {
        onRequestClose();
        return;
      }
      // Se hasChanges é true mas onRequestClose não foi fornecido,
      // mostra confirmação padrão para proteger contra perda de dados
      // onRequestClose deve sempre ser fornecido quando hasChanges=true, mas como fallback
      // mostramos uma confirmação padrão
      const confirmarFechar = window.confirm(
        'Você tem alterações não salvas. Deseja realmente fechar? O conteúdo será perdido.'
      );
      if (!confirmarFechar) {
        // Usuário cancelou, não fecha o modal
        return;
      }
      // Usuário confirmou, fecha o modal
      console.warn('Modal fechado com mudanças não salvas. onRequestClose deveria ter sido fornecido quando hasChanges=true.');
    }
    // Se não há mudanças, fecha normalmente
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleClose} >
      {/* Clique no overlay fecha o modal (com confirmação se houver mudanças não salvas) */}
      <div
        className={`modal-content modal-${size}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="modal-close" onClick={handleClose}>
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
};

