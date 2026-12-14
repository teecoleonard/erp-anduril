# Documentação do ERP Anduril

Índice único da documentação. Visão geral do produto e da stack: [README do projeto](../README.md).

## Estrutura

```
docs/
├── README.md                  ← este índice
├── referencia-rapida.md       endpoints, queries e checklist
├── arquitetura/               como o sistema é construído
├── cnab/                      integração bancária (CNAB 240 Sicoob)
│   ├── guias/                 passo a passo para o usuário
│   └── especificacoes/        layout dos arquivos de remessa e retorno
├── contratos/reajustes/       sistema de reajustes e saldo devedor
├── desenvolvimento/           ambiente, build e debug
│   └── electron/
└── historico/                 análises e relatórios antigos (só consulta)
```

## Arquitetura

- [Princípios de arquitetura](arquitetura/principios.md): sincronização automática, imutabilidade de boletos, dados derivados vs. armazenados, fluxos padrão e decisões-chave
- [Banco de dados](arquitetura/banco-de-dados.md): tabelas, colunas e relacionamentos do SQLite
- [Referência rápida](referencia-rapida.md): endpoints, queries úteis e checklist

## Módulos

### CNAB 240 (Sicoob)
- Guias: [Como gerar remessa](cnab/guias/como-gerar-remessa.md) · [Como importar retorno](cnab/guias/como-importar-retorno.md)
- Especificações: [CNAB 240 Sicoob implementado](cnab/especificacoes/sicoob-cnab240.md) · [Arquivo de retorno](cnab/especificacoes/sicoob-retorno.md)

### Contratos: reajustes
- [Visão geral](contratos/reajustes/README.md)
- [Solução de sincronização do saldo devedor](contratos/reajustes/solucao-sincronizacao.md)
- [Arquitetura e fluxos](contratos/reajustes/arquitetura.md)
- [Guia de testes](contratos/reajustes/guia-testes.md)
- [Reajustes a longo prazo (30+ anos)](contratos/reajustes/longo-prazo.md)

### Backend: módulos com README próprio
- [Backup](../backend/src/backup/README.md)
- [Filtros de exceção](../backend/src/common/filters/README.md)
- [Logger](../backend/src/common/logger/README.md)

## Desenvolvimento

- [Configuração do `.env`](desenvolvimento/configuracao-env.md)
- Electron: [Build e distribuição](desenvolvimento/electron/build.md) · [Checklist de build](desenvolvimento/electron/build-checklist.md) · [Debug](desenvolvimento/electron/debug.md) · [Incluir Node.js no build](desenvolvimento/electron/incluir-node.md) · [Assinatura digital (Windows)](desenvolvimento/electron/assinatura-digital.md)

## Histórico

[historico/](historico/README.md) guarda análises, planos e relatórios de sessões de correção (CNAB, reajustes, Electron). Eles descrevem o estado do código **na época em que foram escritos** e não são mantidos. Para o comportamento atual, consulte as seções acima ou o código.

## Convenções

- Documento novo entra na pasta do assunto, com nome em `minusculas-com-hifen.md`, e é linkado neste índice.
- Relatórios de sessão ("resumo", "conclusão", "status") vão para `historico/` ou para a descrição do commit/PR, e não para a raiz do repositório nem para `backend/` ou `electron/`.
- Arquivos `.md` ficam em UTF-8 com quebras de linha LF.
