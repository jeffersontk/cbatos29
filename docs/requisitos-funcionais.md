# Requisitos funcionais da plataforma CB Atos 29

Referência: 28/11/2026. **Implementado** significa presente no código; não comprova
implantação no Linux. **Configurável** exige uma dependência externa operacional.
**Planejado** não representa funcionalidade entregue.

## Atores e permissões

| Ator ou condição | Acesso de gestão |
|---|---|
| Visitante sem conta | Site, agenda pública, catálogo e pedidos públicos |
| Cadastrado comum (`member_common`) | Portal próprio, família, solicitações e participação nas atividades disponíveis |
| Integrante da igreja (`churchMember`) | Benefícios do vínculo, incluindo eventos exclusivos e vitrine; não concede gestão |
| Administrador (`admin`) | Gestão global, papéis, verificações, redes, grupos e comércio |
| Liderança geral de células (`cells_general_leader`) | Todas as redes/células, coordenações, liderança local e cadastros comuns |
| Coordenador de rede (`network_coordinator`) | Células, participantes e solicitações das redes atribuídas |
| Líder de célula (`cell_leader`) | Células em que é primeiro ou segundo líder e seus cadastros comuns |
| Líder/sublíder de ministério (`ministry_leader`, `ministry_subleader`) | Próprio ministério, interesses, voluntários e escalas; também cadastros comuns da comunidade |
| Professor (`ebd_teacher`) | Turmas atribuídas, matrículas, aulas, presença e materiais |
| Responsável pela loja (`store_manager`) | Produtos, regras de encomenda, pedidos e retirada |
| Empreendedor verificado (`entrepreneurVerified` + vínculo com igreja) | Publicação e manutenção dos próprios negócios |

Papéis se acumulam na mesma conta. Atribuição de cônjuge ou vínculo familiar não
concede responsabilidade. Líderes de ministério têm leitura de cadastros mais
abrangente do que sua equipe; essa é uma regra atual, não um isolamento por ministério.
Contas privilegiadas e papéis não podem ser alterados por gestores comuns.

**Eventos são uma gestão compartilhada:** administrador, liderança geral,
coordenadores, líderes de célula, líderes/sublíderes de ministério e professores
podem criar e operar eventos. O código atual não restringe eventos ao criador,
à rede ou ao ministério. Loja e EBD não são concedidas automaticamente a todos eles.
Todos os papéis de gestão podem consultar a agenda; compromissos manuais são do admin.

## Identidade e acesso

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-001 | Cadastrar com nome, e-mail, telefone, bairro e senha; criar acesso comum imediato, sem atribuir liderança ou vínculo religioso | Implementado |
| RF-002 | Entrar por e-mail/senha e sair revogando a sessão; direcionar ao dashboard ou portal conforme os papéis | Implementado |
| RF-003 | Ativar cadastro importado e redefinir senha por link temporário de uso único | Configurável: entrega real por e-mail |
| RF-004 | Entrar/cadastrar com Google e conectar conta existente somente com sessão original e identidade compatível | Configurável: OAuth Google |
| RF-005 | Administrador atribuir múltiplos papéis; impedir autoelevação e remoção do último admin ativo | Implementado |
| RF-006 | Confirmar separadamente vínculo com a igreja e verificação do empreendedor; exigir vínculo para verificar empreendedor | Implementado |

## Pessoas, famílias e portal

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-007 | Cadastrar, consultar, buscar, filtrar, editar, arquivar e restaurar pessoas dentro do escopo permitido | Implementado |
| RF-008 | Importar CSV com modelo, separadores aceitos e relatório por linha; preservar linhas válidas e rejeitar e-mails duplicados | Implementado |
| RF-009 | Titular editar nome, telefone, bairro e aniversário; alteração de e-mail depender de revisão administrativa | Implementado |
| RF-010 | Após aprovar mudança de e-mail, invalidar credenciais antigas de acesso/recuperação conforme o fluxo | Implementado |
| RF-011 | Titular ou gestor autorizado cadastrar, editar e excluir familiares; familiar vinculado consumir vaga na célula do titular | Implementado |
| RF-012 | Portal reunir perfil, família, célula, ensino, eventos, ministérios, escalas, agenda, pedidos e bilhetes próprios | Implementado |
| RF-013 | Home de gestão mostrar indicadores e atalhos permitidos; não expor módulos ou contagens fora do acesso do perfil | Implementado |

O campo "pessoas cadastradas" conta cadastros não arquivados no escopo. Não deve
ser interpretado como número de integrantes reconhecidos da igreja.

## Células, coordenação e redes

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-014 | Admin/geral criar e editar redes, com nome, cor e até duas contas coordenadoras distintas e elegíveis | Implementado |
| RF-015 | Criar células com rede, bairro, horário, foco, capacidade e uma ou duas lideranças distintas; manter compatibilidade com células sem rede/líder | Implementado |
| RF-016 | Geral gerir todas as células; coordenador somente redes atribuídas; líder local somente células atribuídas a uma das suas contas líderes | Implementado |
| RF-017 | Coordenador criar células e atribuir liderança na sua rede; líder local não mudar a própria liderança nem a rede | Implementado |
| RF-018 | Solicitar entrada/transferência, revisar pedidos e alterar vínculo somente na aprovação; rejeição não transferir a pessoa | Implementado |
| RF-019 | Transferir exigindo gestão de origem e destino; geral/admin abrangem todas. Aprovação de solicitação não contornar essa regra | Implementado |
| RF-020 | Contar membros e familiares vinculados na lotação; impedir excedentes inclusive em operações concorrentes | Implementado |
| RF-021 | Arquivar célula somente sem participantes; proteger contas de líderes ativos e coordenadores contra remoção indevida | Implementado |
| RF-022 | Restaurar célula sem recolocar liderança inelegível; preservar o primeiro líder durante a migração | Implementado |
| RF-023 | Registrar pedidos de expansão com bairro, interessados, possível líder e andamento; gestão de status pela administração | Implementado |

A configuração da igreja usa três redes e uma liderança geral. O seed reproduz
esse arranjo. O serviço admite redes adicionais e não impõe unicidade global do
papel de liderança geral; atribuir esse papel permanece uma decisão administrativa.
O cadastro de casamento não é usado para selecionar ou autorizar coordenadores.

## EBD

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-024 | Admin criar turmas e designar professor elegível; professor editar somente suas turmas | Implementado |
| RF-025 | Matricular/cancelar participação respeitando capacidade e autorização; professor administrar sua turma sem receber diretório global de pessoas | Implementado |
| RF-026 | Agendar/cancelar aulas, abrir check-in e manter código visível somente para os responsáveis | Implementado |
| RF-027 | Aluno ativo usar código na janela da aula; professor/admin registrar e corrigir presença; frequência derivar dos registros | Implementado |
| RF-028 | Professor/admin enviar e excluir materiais; download apenas para os responsáveis e matriculados autorizados | Implementado |

## Ministérios e serviço

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-029 | Admin criar ministério e designar líder; líder/sublíder operar somente os ministérios atribuídos | Implementado |
| RF-030 | Membro manifestar interesse/disponibilidade; liderança acompanhar conversa e integração | Implementado |
| RF-031 | Liderança gerir participantes, função e vínculo ativo; integrar interessado à equipe e interromper vínculos quando necessário | Implementado |
| RF-032 | Criar/cancelar escalas e tratar substituições, bloqueando sobreposição de horários do mesmo voluntário | Implementado |
| RF-033 | Participante confirmar escala ou solicitar substituição no portal; não responder pela conta de outra pessoa | Implementado |

## Eventos e calendário

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-034 | Criar rascunho, publicar/cancelar e configurar modalidade gratuita, paga pública ou paga exclusiva para integrantes | Implementado |
| RF-035 | Inscrição gratuita pelo portal confirmar ou entrar em espera; liberar vaga promovendo o próximo elegível na ordem | Implementado |
| RF-036 | Comprar/reservar participação pública pela loja como visitante ou autenticado; evento exclusivo exigir conta e vínculo confirmado | Implementado |
| RF-037 | Participação paga ficar reservada até confirmação manual; confirmar pedido não registrar recebimento financeiro | Implementado |
| RF-038 | Revalidar evento e vínculo na confirmação/check-in; aceitar apenas código válido na janela do evento e impedir entrada duplicada | Implementado |
| RF-039 | Compartilhar a capacidade entre inscrições do portal e bilhetes da loja, sem duplicação de vaga | Implementado |
| RF-040 | Agenda agregar aulas, eventos, escalas e compromissos manuais segundo a visibilidade; itens derivados editados na origem | Implementado |
| RF-041 | Admin criar compromisso manual público, de membros ou privado, com recorrência semanal/mensal e fim definido | Implementado |
| RF-042 | Filtrar agenda por período/categoria/origem; titular optar por divulgar dia/mês do aniversário somente a autenticados | Implementado |

Bilhete pela loja representa uma pessoa por evento. A modalidade exclusiva é
reservada ao próprio titular reconhecido; não há compra em lote para acompanhantes.
No calendário público não devem aparecer inscritos, códigos, escalas pessoais nem aniversários.

## Loja, retirada e encomendas

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-043 | Publicar/arquivar produtos com categoria, descrição, preço e estoque; gestão por admin/responsável da loja | Implementado |
| RF-044 | Criar pedido de visitante sem conta e autenticado com vínculo ao titular; não vincular pedido a conta existente só por e-mail | Implementado |
| RF-045 | Recalcular total em centavos no servidor, validar itens e reservar estoque/capacidade atomicamente | Implementado |
| RF-046 | Bloquear repetição de `requestId` sem revelar recibo anterior | Implementado |
| RF-047 | Definir regras de encomenda, prazo, capacidade, preparação e limites de quantidade; exigir aceite da versão vigente e guardar snapshot | Implementado |
| RF-048 | Pedido físico seguir solicitado → confirmado → preparação → pronto → retirado; retirada exigir código do comprador | Implementado |
| RF-049 | Pedido somente de ingressos encerrar o fluxo de gestão na confirmação, sem preparação ou retirada física | Implementado |
| RF-050 | Cancelar pedido elegível e devolver reserva uma vez; impedir cancelamento de retirada encerrada ou participação já utilizada | Implementado |
| RF-051 | Consultar pedido próprio autenticado ou recibo privado por segredo; visitante guardar o link entregue ao finalizar | Implementado |

O visitante consulta pelo link, mas não possui cancelamento autenticado pelo portal;
deve recorrer ao responsável pela loja. Não há envio automático do recibo por e-mail.
Não há entrega domiciliar, cálculo de frete ou transportadora: a retirada é na igreja.

## Portal do empreendedor

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-052 | Pessoa com vínculo e verificação de empreendedor criar rascunho, publicar imediatamente e editar seus negócios ativos | Implementado |
| RF-053 | Vitrine mostrar negócios publicados e contatos escolhidos somente a integrantes reconhecidos; catálogo público não expor esses dados | Implementado |
| RF-054 | Administrador arquivar publicação; revogação de verificação bloquear edição/publicação sem apagar consulta aos registros próprios | Implementado |

Não há aprovação de cada publicação. A administração verifica a pessoa; um negócio
publicado fica visível enquanto o proprietário e a publicação continuam elegíveis.

## Administração técnica e entregas futuras

| ID | Requisito e critério de aceite | Estado |
|---|---|---|
| RF-055 | Executar bootstrap explícito e seed determinístico; preservar dados anteriores e evitar duplicação por reexecução | Implementado |
| RF-056 | Gerar backup consistente de banco e materiais com manifesto de completude | Implementado; agendamento externo |
| RF-057 | Registrar ações de gestão nos domínios que possuem auditoria; consultar histórico administrativo permitido | Implementado; não é auditoria integral de acessos |
| RF-058 | Processar pagamento online, receber confirmação de provedor, conciliar e estornar | Planejado |
| RF-059 | Operar tesouraria, dízimos/ofertas, centros de custo e relatórios financeiros | Planejado |
| RF-060 | Enviar campanhas, avisos segmentados, lembretes e notificações de atividades/pedidos | Planejado |
| RF-061 | Gerenciar todo o conteúdo institucional por editor/CMS | Não implementado como módulo completo |
| RF-062 | Paginar listas extensas com 10/25/50 registros, intervalo/total e navegação; aplicar busca/filtros antes de paginar e reiniciar ao mudar o resultado/grupo | Implementado na interface; snapshots completos |

## Referências de implementação

Papéis e navegação: `src/lib/auth/session.ts`. Comunidade e escopos:
`src/lib/server/community.ts`, `records.ts`, `members.ts`, `cells.ts`, `cell-networks.ts`.
Ensino e atividades: `src/lib/server/activities/`. Loja e empreendedores:
`src/lib/server/commerce/`. Testes: `tests/` e `scripts/smoke.ts`.

Critérios de aceite devem ser verificados com administrador, responsáveis e membro
comum, incluindo uma conta com papéis acumulados e tentativas fora do escopo.
