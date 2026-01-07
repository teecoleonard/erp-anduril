import './CNAB.css';

export const CNAB = () => {
  return (
    <div className="cnab-page">
      <div className="page-header">
        <h1>CNAB</h1>
      </div>

      <div className="cnab-sections">
        <div className="cnab-card">
          <h2>Remessas</h2>
          <p>Gerenciar remessas CNAB para envio ao banco</p>
          <button className="btn-primary">Nova Remessa</button>
        </div>

        <div className="cnab-card">
          <h2>Retornos</h2>
          <p>Processar arquivos de retorno do banco</p>
          <button className="btn-primary">Processar Retorno</button>
        </div>
      </div>
    </div>
  );
};

