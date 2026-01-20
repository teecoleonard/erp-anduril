import { ReactNode, useEffect, useRef, useState } from 'react';
import './Modal.css';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'small' | 'medium' | 'large';
  onRequestClose?: () => void;
  hasChanges?: boolean; // Indica se há mudanças no formulário
}

export const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  children, 
  size = 'medium',
  onRequestClose,
  hasChanges = false
}: ModalProps) => {
  const modalContentRef = useRef<HTMLDivElement>(null);
  const focusedElementRef = useRef<HTMLElement | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  // Gerenciar scroll do body e focus
  useEffect(() => {
    if (isOpen) {
      // Salvar qual elemento tinha focus antes de abrir o modal
      focusedElementRef.current = document.activeElement as HTMLElement;
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
      
      // Restaurar focus no elemento que tinha focus antes do modal abrir
      // Usar setTimeout para garantir que o DOM está pronto
      setTimeout(() => {
        if (focusedElementRef.current && document.contains(focusedElementRef.current)) {
          focusedElementRef.current.focus();
        }
      }, 0);
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const handleClose = () => {
    // Só mostra confirmação se houver mudanças no formulário
    if (hasChanges) {
      setShowConfirmation(true);
    } else {
      // Se não há mudanças, fecha direto
      if (onRequestClose) {
        onRequestClose();
      }
      onClose();
    }
  };

  const handleConfirmClose = () => {
    setShowConfirmation(false);
    
    // Chamar onRequestClose se existe (para limpeza de dados)
    if (onRequestClose) {
      onRequestClose();
    }
    
    onClose();
  };

  const handleCancelClose = () => {
    setShowConfirmation(false);
  };

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Só fecha se o clique foi diretamente no overlay, não nos filhos
    // E se não está mostrando confirmação
    if (e.target === e.currentTarget && !showConfirmation) {
      handleClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div
        ref={modalContentRef}
        className={`modal-content ${showConfirmation ? 'modal-small' : `modal-${size}`}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: showConfirmation ? 'none' : 'block' }}>
          <div className="modal-header">
            <h2>{title}</h2>
            <button className="modal-close" onClick={handleClose}>
              ×
            </button>
          </div>
          <div className="modal-body">{children}</div>
        </div>
        
        {showConfirmation && (
          <div className="modal-confirmation">
            <div className="confirmation-content">
              <h3>Deseja realmente sair?</h3>
              <p>Todo conteúdo será perdido.</p>
              <div className="confirmation-actions">
                <button 
                  className="btn-cancel" 
                  onClick={handleCancelClose}
                >
                  Cancelar
                </button>
                <button 
                  className="btn-confirm" 
                  onClick={handleConfirmClose}
                >
                  Sair
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

