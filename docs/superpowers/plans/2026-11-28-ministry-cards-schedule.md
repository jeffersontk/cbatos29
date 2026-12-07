# Cards de ministérios, página de detalhes e escala por encontro

Solicitado: listar ministérios como cards com responsável, abrir uma página de
detalhes ao clicar; criar escala com checkboxes EBD 09:00, culto 10:45 manhã,
culto 17:00 tarde e culto 19:30 noite; liderança cadastra funções do ministério.

## Decisões e contrato
- /dashboard/ministries: catálogo paginado de cards, responsável atual, sublíder
  opcional, status e contagem de voluntários, CTA para rota [id]. Sem selector ou
  blocos de equipe/escala na listagem. Criação por admin/geral no próprio catálogo.
- /dashboard/ministries/[id]: conteúdo de gestão existente limitado ao ID da rota,
  link de retorno e autorização real via snapshot capabilities. Sem fallback para
  outro ministério quando ID não existir ou não estiver no escopo. Responder 404.
- Manter subgrupos, equipes, permissões da hierarquia e paginação existentes.
- Nova escala: data, voluntário, subgrupo quando aplicável, função cadastrada,
  checkboxes de encontros. Uma seleção gera uma escala por encontro.
  Edição/substituição de registro existente mantém formulário individual para não
  transformar silenciosamente registros antigos em outro encontro.
- `MinistryScheduleDraft` em types: Partial<ServingAssignmentRecord> &
  {date?:string;services?:MinistryServiceKey[];durationMinutes?:number}.
- `MinistryServiceKey`: 'ebd'|'morning'|'afternoon'|'evening'. Constante pública
  ministryServices em lib/activities/services.ts, labels e starts 09:00,10:45,17:00,19:30.
- Nova ação `assignment.schedule` recebe {assignment:{ministryId,groupId?,memberId,
  role,date,services,durationMinutes,notes?}}, cria tudo atomicamente reusando as
  validações de saveAssignment, rejeita seleção vazia/inválida/repetida, função fora
  do catálogo, horário passado e conflitos (inclusive último item do lote).
  Fuso America/Sao_Paulo, offsets locais padronizados -03:00, duração padrão90min
  configurável15..240. Usuário consultado sobre duração; UI permite ajustar.
- `ministry.roles.save` recebe {id,roles:string[]}, exige gestão de pessoas/settings,
  normaliza e valida até50 funções, mantém históricos. Usa coluna openRoles existente.
- Componente MinistryRolesPanel edita catálogo por liderança; sublíder/grupolíder
  somente lê. MinistryDetailsForm não repete gestão de funções nem limpa catálogo.
- Nova função só cadastrada pela liderança; formulário de escala seleciona catálogo,
  bloqueia novas escalas sem função cadastrada. Registros antigos mantêm função
  histórica ao editar/substituir sem troca de função. API legada preservada para
  compatibilidade; se catálogo não vazio valida função nova, aceita função antiga
  inalterada no registro existente.

## Tarefas
1. Backend/services/types/actions: testes de lote atômico, conflitos, fuso e escopo.
2. Forms/roles UI: checkbox multi-encontro e catálogo com testes e mobilefirst.
3. Root: catálogo cards, rota detalhes, integração forms/roles e regressões HTTP.
4. Revisão, testes/lint/tipos/build e navegador. Sem deploy/commit/seed.

## Correção expressa pelo usuário
Conflito é exclusivamente a mesma pessoa, na mesma data e encontro, em ministérios
diferentes. Remover duração do formulário; intervalos estimados de90min continuam
somente para compatibilidade com agenda. Encontros distintos não conflitam mesmo
quando seus intervalos estimados se sobrepõem. Mesmo ministério permite funções
diferentes; impede duplicata exata da mesma função/pessoa/subgrupo/encontro.

## Verificação concluída
- 146 testes e 32 verificações HTTP passaram; tipos e build passaram.
- Lint sem erros; permanecem quatro avisos preexistentes do AuthShell do usuário.
- Catálogo, navegação para detalhe e seleção simultânea de dois encontros
  conferidos no navegador; formulário conferido em393px sem overflow horizontal.
- Revisão independente sem bloqueadores. Corrigida elegibilidade do líder do
  grupo com vínculo ativo, mesmo sem linha redundante de integrante do grupo.
- Nenhum cadastro ou escala local alterado nos testes de interface; HTTP usou
  banco temporário. Sem migração, seed, commit, push ou deploy nesta etapa.
