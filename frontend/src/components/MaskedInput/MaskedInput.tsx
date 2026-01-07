import { InputHTMLAttributes, forwardRef } from 'react';
import { useMask } from '../../hooks/useMask';
import './MaskedInput.css';

interface MaskedInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  mask: 'cpf' | 'cnpj' | 'cpfCnpj' | 'phone' | 'cep' | 'currency';
  onChange?: (value: string) => void;
  value?: string;
}

export const MaskedInput = forwardRef<HTMLInputElement, MaskedInputProps>(
  ({ mask, onChange, value, ...props }, ref) => {
    const { applyMask } = useMask();

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const maskedValue = applyMask(e.target.value, mask);
      if (onChange) {
        onChange(maskedValue);
      }
    };

    const displayValue = value ? applyMask(value, mask) : '';

    return (
      <input
        {...props}
        ref={ref}
        type="text"
        value={displayValue}
        onChange={handleChange}
        className={`masked-input ${props.className || ''}`}
      />
    );
  },
);

MaskedInput.displayName = 'MaskedInput';

