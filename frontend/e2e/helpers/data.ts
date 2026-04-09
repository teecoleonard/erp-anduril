export function uniqueSuffix(): string {
  return `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
}

function cpfCheckDigit(base: string): string {
  let sum = 0;
  for (let i = 0; i < base.length; i += 1) {
    sum += Number(base[i]) * (base.length + 1 - i);
  }
  const mod = sum % 11;
  return String(mod < 2 ? 0 : 11 - mod);
}

export function generateValidCpf(seed?: number): string {
  const source = String(seed ?? Date.now()).replace(/\D/g, '').padStart(9, '0').slice(-9);
  const d1 = cpfCheckDigit(source);
  const d2 = cpfCheckDigit(`${source}${d1}`);
  return `${source}${d1}${d2}`;
}

export function buildScenarioData() {
  const suffix = uniqueSuffix();
  return {
    clienteNome: `Playwright Cliente ${suffix}`,
    clienteCpf: generateValidCpf(),
    terrenoMatricula: `PW-MAT-${suffix}`,
    contratoNumero: `PW-CON-${suffix}`,
    retornoArquivoNome: `retorno-exemplo-${suffix}.txt`,
  };
}
