import { ReactNode } from 'react';
import './FormField.css';

interface FormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  hint?: string;
}

export const FormField = ({ label, error, required, children, hint }: FormFieldProps) => {
  return (
    <div className="form-field">
      <label className="form-label">
        <span className="form-label-text">
          {label}
          {required && <span className="required">*</span>}
        </span>
      </label>
      {children}
      {error && <span className="form-error">{error}</span>}
      {hint && !error && <span className="form-hint">{hint}</span>}
    </div>
  );
};

