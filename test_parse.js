// Test the parseValor logic
const valor_str = '000000000366667';
const valor_int = parseInt(valor_str.trim() || '0', 10);
const resultado = valor_int / 100;

console.log('String:', valor_str);
console.log('Int:', valor_int);
console.log('Resultado (Reais):', resultado);
console.log('');
console.log('COMPARAÇÃO:');
console.log('Esperado: R$ 3666.67');
console.log('Obtido: R$', resultado);
console.log('Correto?', resultado === 3666.67 ? '✓ SIM' : '✗ NÃO');
