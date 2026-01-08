/**
 * Serviço para busca de endereço por CEP usando a API ViaCEP
 * https://viacep.com.br/
 */

export interface EnderecoViaCEP {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  ibge: string;
  gia: string;
  ddd: string;
  siafi: string;
  erro?: boolean;
}

export const cepService = {
  /**
   * Busca endereço por CEP
   * @param cep CEP com ou sem formatação (00000000 ou 00000-000)
   * @returns Endereço completo ou null se não encontrado
   */
  buscarPorCEP: async (cep: string): Promise<EnderecoViaCEP | null> => {
    try {
      // Remove formatação do CEP
      const cepLimpo = cep.replace(/\D/g, '');

      // Valida se tem 8 dígitos
      if (cepLimpo.length !== 8) {
        throw new Error('CEP deve ter 8 dígitos');
      }

      // Busca na API ViaCEP
      const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);

      if (!response.ok) {
        throw new Error('Erro ao buscar CEP');
      }

      const data: EnderecoViaCEP = await response.json();

      // ViaCEP retorna { erro: true } quando não encontra
      if (data.erro) {
        return null;
      }

      return data;
    } catch (error) {
      console.error('Erro ao buscar CEP:', error);
      throw error;
    }
  },

  /**
   * Formata CEP para exibição (00000-000)
   */
  formatarCEP: (cep: string): string => {
    const cepLimpo = cep.replace(/\D/g, '');
    if (cepLimpo.length !== 8) return cep;
    return `${cepLimpo.substring(0, 5)}-${cepLimpo.substring(5)}`;
  },
};

