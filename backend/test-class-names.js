// Teste simples para verificar qual seria a classe gerada
const statuses = ['ativo', 'inativo', 'cancelado', 'finalizado', 'inadimplente', 'a_vencer', 'vencido'];

console.log('Classes CSS que serão geradas:\n');
statuses.forEach(status => {
  const className = `status-badge status-${status}`;
  console.log(`Status: "${status}" → className: "${className}"`);
});

console.log('\n✅ Todas as classes devem existir no CSS!');
