import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3000',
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
      console.error('Timeout na requisição. Verifique se o backend está rodando.');
      alert('Erro de conexão: O servidor não está respondendo. Verifique se o backend está rodando na porta 3000.');
    } else if (error.response) {
      // Erro com resposta do servidor
      console.error('Erro na resposta:', error.response.status, error.response.data);
    } else if (error.request) {
      // Erro sem resposta (servidor não alcançável)
      console.error('Erro na requisição:', error.request);
      alert('Erro de conexão: Não foi possível conectar ao servidor. Verifique se o backend está rodando em http://localhost:3000');
    } else {
      console.error('Erro:', error.message);
    }
    return Promise.reject(error);
  },
);

export default api;


