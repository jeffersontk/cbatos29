# Hierarquia dos ministérios e transmissão

Requisitos: liderança geral de todos os ministérios; líder de ministério gerencia
entrada de pessoas e escalas; sublíder somente escalas; subgrupos com líderes;
transmissão restrita ao subgrupo Transmissão do Gênesis, além da administração.

Decisões: um sublíder por ministério nesta interface; cada subgrupo tem líder e
vários integrantes, um membro pode participar de vários grupos. O líder do grupo
gerencia somente as escalas do próprio grupo, sem admitir pessoas no ministério.
Admin e liderança geral criam/arquivam ministérios e designam seus líderes.
Líder do ministério organiza subgrupos, subliderança e integrantes. Nenhuma
permissão se baseia apenas em texto livre/nome; vínculos reais são revalidados.

Contrato backend/UI:
- papel `ministries_general_leader`, cumulativo, atribuído pelo admin.
- MinistryRecord: subLeaderId?:string|null, subLeaderName?:string,
  canManagePeople?,canManageSchedule?,canManageSettings? booleanos.
- MinistryGroup: id,ministryId,name,leaderId,leaderName,archived boolean,
  canManageSchedule?:boolean.
- ActivitySnapshot: ministryGroups?:MinistryGroup[],
  ministryGroupMembers?:{groupId,memberId,memberName}[] (somente escopo permitido).
- ServingAssignmentRecord: groupId?:string|null.
- ministry.save recebe subLeaderId; ministry.group.save recebe group
  {id?,ministryId,name,leaderId,archived?}; ministry.group.member recebe
  {groupId,memberId,active:boolean}; assignment.save recebe groupId.
- AppSession: canManageMinistries? derivado de vínculo atual; canManageBroadcast?
  derivado de pertencimento/liderança no grupo vinculado, sempre com ministério,
  grupo e vínculo ativos. Entrada do dashboard libera somente módulos autorizados.
- landing.settings.broadcastGroupId:string|null: admin escolhe grupo responsável
  (Transmissão do Gênesis); configuração protegida de alteração por outros papéis.
- /dashboard/transmission e /api/broadcast GET/PUT expõem somente watchTitle,
  watchDescription,watchUrl,watchArchive,revision,updatedAt. PUT rejeita outros
  campos, preserva demais configurações e usa conflito 409 de revisão global.
- Remover edição Assistir online de Personalizar site e substituí-la por acesso
  à área de transmissão; admin mantém escolha de grupo responsável.

Tarefas:
1. Backend: migração 9, ações/grupos/escalas, escopos, snapshots, autenticação e
   testes de autorização/revogação/isolamento. Fixtures de downgrade e versões.
2. UI: sublíder, subgrupos/líderes/integrantes, escalas por grupo e controles por
   capacidade; testes de renderização e papel no editor de membros.
3. Transmissão: API restrita, formulário dedicado, configuração de grupo admin,
   entradas no dashboard e testes de edição parcial/conflitos.
4. Revisão, backup e migração local, testes, lint, tipos, build e HTTP.

Preservar edições existentes do usuário. Não fazer commit, push ou deploy.

## Resultado
- Backend e UI concluídos; revisão independente sem bloqueadores de segurança.
- Subliderança comum deriva da atribuição e vínculo ativo, sem ampliar papéis.
- Subgrupo tem um líder; liderança atribuída também conta como participação para
  transmissão, sem exigir uma segunda linha redundante de integrante.
- 130 testes, 30 verificações HTTP, tipos e build passaram. Lint sem erros, com
  quatro avisos preexistentes no AuthShell preservado do usuário.
- Backup criado antes da migração local para versão 9; nenhum seed foi executado.
- Conferidos ministérios e transmissão no navegador, incluindo largura de 393px.
- Base local contém Comunicação, sem Gênesis/subgrupo Transmissão configurados.
  A vinculação deve ser feita pelo admin com as lideranças e integrantes corretos.
