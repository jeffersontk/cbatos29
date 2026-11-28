# Hierarquia das células

Autorizado pelo usuário: aplicar líder geral → redes Azul/Amarela/Vermelha,
cada rede com duas contas coordenadoras (casal), células com uma ou duas contas
líderes. Casamento não concede permissão. Papéis acumuláveis, dados existentes preservados.

## Contrato e decisões
- Papéis `cells_general_leader`, `network_coordinator`, além de `cell_leader`.
- Liderança geral gerencia todas as células e redes; coordenador apenas células
  das redes às quais está atribuído; líder apenas células em que é um dos líderes.
- Administrador atribui papéis; admin/geral atribuem coordenadores às redes.
- Admin/geral criam células e atribuem redes/líderes; coordenadores atribuem
  líderes e criam células na própria rede. Líder local edita dados operacionais,
  sem alterar a própria liderança ou rede. Transferências exigem acesso à origem
  e ao destino, salvo administrador/geral, que também vinculam pessoas sem célula.
- SQLite incremental: cells.coLeaderId e cells.networkId nullable; tabelas
  cell_networks(id,name,color), cell_network_coordinators(networkId,memberId).
  leaderId antigo preservado. Redes sem coordenador e células sem rede permitidas
  para migração, mas somente admin/geral as gerenciam salvo líderes já atribuídos.
- CommunityCell campos opcionais coLeaderId,networkId,networkName.
- CommunitySnapshot campos opcionais networks:CellNetwork[], cellLeadership:
  {canCreateCells:boolean,canAssignLeaders:boolean,canManageNetworks:boolean,managedCellIds:string[]}.
- CellNetwork {id,name,color:'blue'|'yellow'|'red',coordinatorIds:string[],coordinatorNames:string[]}.
- Ação `network.save` payload {network:{id?,name,color,coordinatorIds:string[]}}.
  Redes max2 coordenadores distintos ativos/aprovados com papel adequado.
- cell.save aceita {cell:{...campos existentes,coLeaderId?,networkId?}}.
  Dois líderes distintos ativos/aprovados com papel cell_leader ou admin.
- Não remover papel/arquivar liderança de rede ou célula ativa sem reassociação.
- O portal comum mantém dados apenas próprios, embora liste células disponíveis.

## Execução
- [x] Backend/migração/escopos/autorização e testes isolados de segurança.
- [x] Interface móvel de redes e seleção das duas contas líderes; papéis no cadastro.
- [x] Seed incremental: geral, 3 redes, 6 coordenadores, 30 células distribuídas,
  exemplos com um/dois líderes, sem sobrescrever edições em reexecuções.
- [x] Testes/lint/tipos/build/smoke, revisão, backup e aplicação no banco local.

Preservar mudanças locais, sem commit/deploy. Serviços e UI podem ser implementados
em paralelo sob o contrato acima, usando a skill subagent-driven-development.

## Resultado
- 96 testes passaram; lint, tipos, build e 26 grupos HTTP aprovados.
- Revisão independente: corrigidos restauração de dupla inválida, candidatos
  sem célula via diretório mínimo, aprovação de transferência entre redes e
  duplicidade de conta no upgrade do seed. Regressões verificadas.
- Papéis acumulados unem escopos sem permitir alterar liderança fora da rede;
  remover atribuição de coordenação revoga imediatamente o acesso àquela rede.
- Candidatos a líder expõem somente id/nome; perfis e famílias fora do escopo
  não são adicionados à visão do coordenador para preencher seletores.
- Backup local criado antes do seed. Banco local: 1 liderança geral, 3 redes,
  2 coordenadores e 10 células por rede, 24 duplas e 6 lideranças individuais.
  Seed reexecutado com zero inclusões; nenhuma violação de chave estrangeira.
- Interface local inspecionada com login de admin e viewport393: redes,
  filtro com 10 células por rede e editor com ambas as contas, sem overflow.
- Guia de uso: docs/hierarquia-celulas.md. Dev server em localhost:3000.

