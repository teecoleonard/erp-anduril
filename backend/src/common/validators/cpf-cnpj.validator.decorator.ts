import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';
import { validarCPF, validarCNPJ, validarCPFouCNPJ } from './cpf-cnpj.validator';

/**
 * Validador customizado para CPF usando class-validator
 */
export function IsCPF(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isCPF',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          return validarCPF(value);
        },
        defaultMessage(args: ValidationArguments) {
          return 'CPF inválido. Verifique os dígitos verificadores.';
        },
      },
    });
  };
}

/**
 * Validador customizado para CNPJ usando class-validator
 */
export function IsCNPJ(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isCNPJ',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          return validarCNPJ(value);
        },
        defaultMessage(args: ValidationArguments) {
          return 'CNPJ inválido. Verifique os dígitos verificadores.';
        },
      },
    });
  };
}

/**
 * Validador customizado para CPF ou CNPJ usando class-validator
 */
export function IsCPFouCNPJ(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      name: 'isCPFouCNPJ',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          return validarCPFouCNPJ(value);
        },
        defaultMessage(args: ValidationArguments) {
          // Detectar se é CPF ou CNPJ para mensagem específica
          const value = args.value as string;
          if (typeof value === 'string') {
            const documentoLimpo = value.replace(/\D/g, '');
            if (documentoLimpo.length === 11) {
              return 'CPF inválido. Verifique os dígitos verificadores.';
            } else if (documentoLimpo.length === 14) {
              return 'CNPJ inválido. Verifique os dígitos verificadores.';
            }
          }
          return 'CPF ou CNPJ inválido. Verifique os dígitos verificadores.';
        },
      },
    });
  };
}

