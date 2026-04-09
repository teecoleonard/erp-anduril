import axios from 'axios';

const envBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
const apiBaseUrl = envBaseUrl?.trim() || 'http://localhost:3000';

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 segundos
});

// Interceptor para tratamento de erros
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.code === 'ECONNABORTED') {
      // Timeout - não mostra alert para não bloquear a UI
      console.error('Timeout na requisição. Verifique se o backend está rodando.');
    } else if (error.response) {
      // Erro com resposta do servidor (backend respondeu, mas com erro)
      console.error('Erro na resposta:', error.response.status, error.response.data);
    } else if (error.request) {
      // Erro sem resposta (servidor não alcançável)
      // Não mostra alert para não bloquear a UI - apenas loga o erro
      // O backend pode estar ainda iniciando, então isso é esperado
      const requestInfo = error.request instanceof XMLHttpRequest 
        ? `URL: ${error.config?.url}, Status: ${error.request.status || 'N/A'}`
        : 'Backend pode estar ainda iniciando ou não está disponível';
      console.error('Erro na requisição:', requestInfo);
    } else {
      console.error('Erro:', error.message);
    }
    return Promise.reject(error);
  },
);

export default api;


