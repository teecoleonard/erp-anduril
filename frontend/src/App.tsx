import { useState } from 'react';

function App() {
  const [count, setCount] = useState(0);

  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>ERP Anduril</h1>
      <p>Sistema de Gestão Local</p>
      <div style={{ marginTop: '2rem' }}>
        <button onClick={() => setCount((count) => count + 1)}>
          Contador: {count}
        </button>
      </div>
      <p style={{ marginTop: '2rem', color: '#666' }}>
        Fase 1: Setup Inicial - Estrutura base criada ✅
      </p>
    </div>
  );
}

export default App;


