/** Mesma conta do backend (ContratosService.aplicarReajuste) */
export const calcularValorReajustado = (valor: number, indice: number): number =>
  Math.round(valor * (1 + indice / 100) * 100) / 100;

/**
 * Valor da parcela antes do último reajuste. O banco guarda só o valor atual e o índice,
 * então procura o valor em centavos que, reajustado, resulta exatamente no valor atual.
 */
export const calcularValorAnterior = (valorAtual: number, indice: number): number => {
  const aproximado = Math.round((valorAtual / (1 + indice / 100)) * 100);
  const centavos = [0, -1, 1]
    .map((ajuste) => aproximado + ajuste)
    .find((candidato) => calcularValorReajustado(candidato / 100, indice) === valorAtual);
  return (centavos ?? aproximado) / 100;
};
