/**
 * Validador de CPF/CNPJ
 * 
 * NOTA: Esta validação é apenas para desenvolvimento e não faz verificação
 * com a Receita Federal. Apenas valida o formato e os dígitos verificadores.
 */

/**
 * Remove caracteres não numéricos
 */
function limparDocumento(documento: string): string {
  return documento.replace(/\D/g, '');
}

/**
 * Valida CPF
 * @param cpf CPF com ou sem formatação (000.000.000-00 ou 00000000000)
 * @returns true se válido, false caso contrário
 */
export function validarCPF(cpf: string): boolean {
  const cpfLimpo = limparDocumento(cpf);

  // Deve ter 11 dígitos
  if (cpfLimpo.length !== 11) {
    return false;
  }

  // Verificar se todos os dígitos são iguais (CPF inválido)
  if (/^(\d)\1{10}$/.test(cpfLimpo)) {
    return false;
  }

  // Calcular primeiro dígito verificador
  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(9))) {
    return false;
  }

  // Calcular segundo dígito verificador
  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(10))) {
    return false;
  }

  return true;
}

/**
 * Valida CNPJ
 * @param cnpj CNPJ com ou sem formatação (00.000.000/0000-00 ou 00000000000000)
 * @returns true se válido, false caso contrário
 */
export function validarCNPJ(cnpj: string): boolean {
  const cnpjLimpo = limparDocumento(cnpj);

  // Deve ter 14 dígitos
  if (cnpjLimpo.length !== 14) {
    return false;
  }

  // Verificar se todos os dígitos são iguais (CNPJ inválido)
  if (/^(\d)\1{13}$/.test(cnpjLimpo)) {
    return false;
  }

  // Calcular primeiro dígito verificador
  let tamanho = cnpjLimpo.length - 2;
  let numeros = cnpjLimpo.substring(0, tamanho);
  const digitos = cnpjLimpo.substring(tamanho);
  let soma = 0;
  let pos = tamanho - 7;

  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== parseInt(digitos.charAt(0))) {
    return false;
  }

  // Calcular segundo dígito verificador
  tamanho = tamanho + 1;
  numeros = cnpjLimpo.substring(0, tamanho);
  soma = 0;
  pos = tamanho - 7;

  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--;
    if (pos < 2) pos = 9;
  }

  resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
  if (resultado !== parseInt(digitos.charAt(1))) {
    return false;
  }

  return true;
}

/**
 * Valida CPF ou CNPJ
 * @param documento CPF ou CNPJ
 * @returns true se válido, false caso contrário
 */
export function validarCPFouCNPJ(documento: string): boolean {
  const documentoLimpo = limparDocumento(documento);
  
  if (documentoLimpo.length === 11) {
    return validarCPF(documento);
  } else if (documentoLimpo.length === 14) {
    return validarCNPJ(documento);
  }
  
  return false;
}

/**
 * Formata CPF
 * @param cpf CPF sem formatação
 * @returns CPF formatado (000.000.000-00)
 */
export function formatarCPF(cpf: string): string {
  const cpfLimpo = limparDocumento(cpf);
  if (cpfLimpo.length !== 11) return cpf;
  return cpfLimpo.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

/**
 * Formata CNPJ
 * @param cnpj CNPJ sem formatação
 * @returns CNPJ formatado (00.000.000/0000-00)
 */
export function formatarCNPJ(cnpj: string): string {
  const cnpjLimpo = limparDocumento(cnpj);
  if (cnpjLimpo.length !== 14) return cnpj;
  return cnpjLimpo.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
}

