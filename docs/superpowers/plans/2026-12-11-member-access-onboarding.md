# Portal do membro, células e primeiro acesso

Solicitação: contas comuns ou somente líderes de célula não recebem visão geral,
cadastro geral de membros ou gestão geral de eventos/calendário. Portal apresenta
células, eventos/calendário e EBD. Líder administra apenas suas células. Papéis
acumulados preservam capacidades explícitas dos outros papéis.

- [x] Restringir rotas/menu e entrada padrão. Admin mantém gestão geral; demais
  perfis entram no portal e acessam apenas os módulos autorizados.
- [x] Lista de integrantes da própria célula, com somente id/nome/célula e marca
  de liderança. Não expor contatos, dados pastorais ou integrantes de outra célula.
- [x] Onboarding persistente para contas existentes e novas, incluindo Google:
  seleção múltipla de ministérios e uma célula, com opções de nenhuma participação
  e adiar. Não conceder papéis nem vínculos aprovados automaticamente.
- [x] Solicitar célula pelo fluxo existente e registrar interesse nos ministérios,
  preservando vínculos/solicitações já existentes. Transação atômica e idempotente.
- [x] Testar papéis combinados, acesso direto, escopo, privacidade, onboarding,
  primeira sessão/retorno, UI, HTTP e build; revisar; publicar com backup.

Ruling: escolhas do onboarding são autodeclarações e seguem confirmação existente
da liderança; atribuir papéis ou confirmar membresia por autoseleção violaria o
modelo de acesso. Adiar fecha o formulário só nesta visita, permitindo voltar.

Contrato GET /api/onboarding => {data:MemberOnboardingData}; POST
{ministryIds:string[],cellId:string|null} => {data,message}. Somente a conta atual.
MemberOnboardingData: completed:boolean; ministries:{id,name}[];
cells:{id,name,neighborhood,leaders}[]; currentCellId:string|null;
pendingCellId:string|null; selectedMinistryIds:string[].

Contrato CommunitySnapshot: cellParticipants?:{id,name,cellId,isLeader}[];
canManageOwnCells?:boolean. Dados calculados no servidor, não por papel enviado
pelo cliente. GET /api/community?view=member e página SSR fornecem o mesmo escopo.

Verificado e publicado: release 4791cca, backup data-2026-12-11_003825.tgz.
183 testes, 36 cenários HTTP, lint e build aprovados. HTTPS público, login/logout,
GET do onboarding autenticado e páginas pessoais confirmados após deploy.
