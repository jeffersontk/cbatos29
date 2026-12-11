# Auditoria de permissões individuais e acumuladas

Data: 11/12/2026. Estado: **há acessos excessivos confirmados; a política ainda
não está integralmente atendida**. Nenhuma correção de produção ou deploy foi
executado nesta auditoria.

## Política considerada

Papéis são cumulativos: as capacidades se somam, mas cada capacidade continua
limitada aos seus próprios recursos. Ser líder de uma célula e professor de uma
turma não deve permitir editar outra célula ou outra turma.

Requisitos da conversa: membro comum usa portal pessoal; líder de célula administra
as células designadas; coordenação administra suas redes; casais são duas contas
com atribuições próprias; professores gerenciam suas turmas; cada ministério tem
seus responsáveis e participantes; cadastro na plataforma não comprova membresia;
empreendedor verificado publica seus próprios negócios imediatamente.

Regra de eventos confirmada pelo usuário durante esta auditoria: **lideranças,
professores e coordenadores gerenciam somente eventos sob sua responsabilidade**.
Administrador mantém gestão geral. Publicação/visualização pública de um evento
não implica acesso à lista privada de inscritos ou à administração desse evento.

## Matriz de responsabilidade e resultado

| Perfil | Acesso esperado | Resultado observado |
|---|---|---|
| Visitante sem sessão | Conteúdo público, produtos e eventos abertos; pedido como visitante | APIs privadas recusam; compra pública funciona; ingresso exclusivo exige membresia verificada. |
| Membro comum | Próprio perfil/família, própria célula e nomes dos integrantes, próprias matrículas/inscrições/pedidos | Isolamento pessoal confirmado. Não administra módulos gerais. |
| Líder de célula | Células em que é líder ou segundo líder; informações administrativas necessárias nesse escopo | Escopo de célula e união com outras funções preservados; sem visão geral nem gestão geral de membros/eventos. |
| Coordenação de rede | Células e participantes das redes atribuídas; sem ampliar a própria rede ou papéis | Isolamento entre redes confirmado; eventos continuam amplos indevidamente. |
| Liderança geral de células | Gestão de redes/células; sem conceder a si privilégios de admin | Gestão de células funciona. O código também concede cadastro geral de membros e eventos globais; eventos violam a regra confirmada. O limite pastoral para pessoas sem célula merece formalização. |
| Líder de ministério | Seu ministério/equipes/participantes e eventos sob sua responsabilidade | Ministério/escala têm escopo, mas cadastro privado de membros/famílias é global; eventos também são globais. |
| Liderança geral de ministérios | Todos os ministérios, suas equipes/escalas; sem configurações exclusivas do admin | Gestão ministerial ampla funciona; herda acesso pastoral global e eventos globais. |
| Sublíder de ministério | Escalas do ministério/grupo atribuído; sem integrar participantes ou alterar configuração geral | Limites de pessoas, configuração e escalas alheias preservados nas combinações testadas. |
| Professor de EBD | Suas turmas, matrículas, aulas, materiais e chamada; eventos sob sua responsabilidade | Servidor protege turma alheia; UI esconde inclusão de aluno que o servidor permite. Eventos alheios ficam administráveis. |
| Responsável pela loja | Produtos/pedidos/retirada; sem dados pastorais, verificação de membresia ou configurações gerais | Separação confirmada. Acumular com professor não amplia loja, mas herda o defeito global de eventos do papel de professor. |
| Administrador | Gestão geral e atribuição explícita de papéis/verificações | Exclusividade de configuração e verificações confirmada. Agenda marcada como privada continua limitada ao dono, inclusive entre administradores. |
| Empreendedor verificado | Publicar/editar os próprios negócios; não assumir negócio de outra pessoa | Propriedade e perda de verificação respeitadas. Não é um papel de gestão geral. |
| Equipe de transmissão | Alterar somente transmissão quando houver atribuição ativa ao grupo configurado | Acesso derivado da atribuição exata; revogação efetiva ao remover integrante, voluntário, grupo, ministério ou conta. |
| Responsável de subgrupo sem papel formal | Gerenciar escalas do subgrupo em que possui vínculo válido | Capacidade derivada funciona sem conceder módulos gerais; revogação de vínculo retira acesso. |

Conta ativa/aprovada, membresia verificada, verificação de empreendedor, papéis e
atribuições de recurso são dimensões diferentes. Uma não deve ser interpretada
automaticamente como todas as outras.

## Desvios confirmados

### PERM-01 — Líder de ministério acessa cadastro pastoral da igreja inteira

**Prioridade alta.** Sem qualquer atribuição a um ministério, o papel
`ministry_leader` já pode ler e-mail, telefone, aniversário e familiares de
membros alheios e editar cadastro de membro comum fora da sua equipe.
`ministries_general_leader` herda a mesma abrangência.

- `src/lib/server/records.ts:29`: `memberManager` é global para esses papéis.
- `src/lib/server/records.ts:90`: leitura de membros não limitada ao ministério.
- `src/lib/server/records.ts:96`: famílias seguem a abrangência global.
- `src/lib/server/records.ts:47`: `canManageMember` permite editar membro comum.
- `src/lib/server/members.ts:53`: gravação usa essa autorização.
- Reprodução em `tests/permissions-community-audit.test.ts:81`.

Esperado: liderança gerencia os participantes do seu ministério e somente os
dados necessários à função; não adquire, pelo nome do papel, cadastro pastoral
global. Dados e funções mais sensíveis devem ter capacidades específicas.

### PERM-02 — Gestão de eventos não possui limite por responsável

**Prioridade alta. Regra expressamente confirmada pelo usuário.** Um professor
consegue consultar inscrições, editar e fazer check-in de um evento alheio.
Os demais papéis aceitos por `eventManager` recebem a mesma capacidade global.
O acúmulo com loja ou outra função apenas carrega esse acesso já excessivo.

- `src/lib/server/activities/shared.ts:26`: predicado global `eventManager`.
- `src/lib/server/activities/events.ts:28`: salva sem conferir responsabilidade.
- `src/lib/server/activities/events.ts:95`: cancelamento por capacidade global.
- `src/lib/server/activities/events.ts:144`: check-in por capacidade global.
- `src/lib/server/activities/snapshot.ts:148`: inscrições de eventos globais.
- `src/lib/server/commerce/snapshot.ts:82`: tickets também dependem da capacidade
  global; a correção deve abranger o comércio, além da tela de eventos.
- `src/lib/server/activities/schema.ts:39` e `src/lib/activities/types.ts:48`:
  evento não tem dono/responsável, ministério ou turma vinculada. O histórico de
  auditoria registra ações, mas não substitui uma relação de responsabilidade.
- Reprodução em `tests/permissions-activities-audit.test.ts:132`.

Esperado: criar atribuição persistida de responsável(s), permitir gestão ao
administrador ou responsável vigente e aplicar o mesmo filtro à leitura, edição,
cancelamento, inscrições, códigos, check-in e tickets. A UI deve refletir essa
capacidade calculada no servidor. Eventos antigos precisam de atribuição
explícita; não devem ser entregues automaticamente a todos os líderes.

### PERM-03 — Professor tem ação legítima no servidor, mas não na tela

**Prioridade média.** O professor da turma pode matricular pelo servidor, mas a
tela só oferece a inclusão ao admin. Isso é bloqueio de trabalho legítimo.

- `src/lib/server/activities/ebd.ts:61`: professor responsável é gestor da turma.
- `src/components/activities/EbdClassWorkbench.tsx:39`: inclusão exige `isAdmin`.
- `src/components/activities/EbdClassWorkbench.tsx:64`: professor pode cancelar,
  criando assimetria entre inclusão e cancelamento.

Esperado: capacidade explícita de matrícula na própria turma, respeitando vagas,
elegibilidade e arquivo. UI e API devem usar a mesma decisão.

## Inconsistência que depende de definição do estado da conta

`approved=0` retira papéis de gestão e impede nova matrícula/inscrição em alguns
fluxos, porém uma pessoa previamente verificada ainda pode:

- publicar seu negócio (`src/lib/server/commerce/catalog.ts:90`);
- comprar ingresso exclusivo (`src/lib/server/commerce/checkout.ts:92`);
- ver a vitrine conforme `churchMember` (`src/lib/server/commerce/snapshot.ts:67`);
- ter check-in de inscrição anterior aceito, desde que não arquivada
  (`src/lib/server/activities/events.ts:154`).

Esses comportamentos foram reproduzidos, mas **não são automaticamente todos
acessos indevidos**. Hoje a UI também usa aprovação como “funções pendentes”; isso
não equivale necessariamente a suspensão, revogação de membresia ou exclusão.
O cadastro novo não exige aprovação por decisão anterior do usuário.

É necessário definir estados inequívocos: acesso à plataforma, atribuições de
gestão, membresia verificada e eventual suspensão. Revogar liderança não deve
retirar uma compra pessoal legítima; suspender uma conta deve ter efeito coerente.
Arquivo e revogação de sessão já foram testados como bloqueios efetivos.

## Combinações e casos de isolamento verificados

- Líder de célula + professor: células designadas e turmas próprias; sem outra
  célula/turma. Herda o problema conhecido de eventos do papel de professor.
- Líder local + coordenação: união das células locais e da rede atribuída;
  outra rede não entra no escopo.
- Duas contas coordenadoras do mesmo casal: atribuições são individuais;
  remover uma não transfere nem conserva acesso por vínculo conjugal.
- Líder de ministério + professor: ministérios e turmas independentes mantêm
  limites operacionais. O acesso pastoral global do ministério continua sendo
  um defeito do papel de origem.
- Sublíder + loja/professor/comum: escala fica no ministério/grupo autorizado;
  não pode integrar pessoas ou alterar outra equipe.
- Loja + outro papel: produtos/pedidos não concedem membros, configurações ou
  verificação. As capacidades adicionais vêm do outro papel, não da loja.
- Mesmo token após remoção de papel/atribuição: servidor recalcula permissões.
- Cookie contendo JSON com papel admin ou flags forjadas: recusado.
- Recurso arquivado e conta arquivada/revogação de sessão: bloqueios testados.
- Portal pessoal: mesma conta continua vendo apenas seu perfil, família e dados
  pessoais, mesmo quando tem acesso de gestão em outra área.

## Cobertura executada

| Camada | Exercício | Resultado |
|---|---|---|
| Composição de rotas/menu | 1.024 subconjuntos dos dez papéis, incluindo vazio, × quatro estados de capacidades derivadas × 13 rotas: **53.248 decisões de rota**; conferência adicional de menu e subrotas | Contrato atual e composição consistentes. Contrato atual ainda contém concessões amplas; isso não as aprova. |
| Comunidade/células | **1.023 combinações não vazias**, leitura de membros/famílias/células e portal pessoal; alterações e revogações direcionadas | União de escopos consistente; PERM-01 reproduzido. |
| Atividades | **1.023 combinações**, leitura de códigos/matrículas/voluntários/escalas/interesses/inscrições e capacidades; **7.161 tentativas reais de mutação** em recursos próprios/alheios | Limites de turma/ministério/grupo preservados; PERM-02 reproduzido. |
| Comércio/configurações | **1.023 combinações**, pedidos próprios/alheios/visitante, ocultação de códigos, produtos, verificações, gravação de configuração e transmissão | Loja/configurações/propriedade e capacidades derivadas preservadas nos cenários; estado de aprovação requer definição. |
| HTTP real | **19 cenários** de papéis individuais e acumulados, **351 verificações** em rotas, APIs pessoais, configuração, sessão rebaixada/arquivada e cookie forjado | Portas de entrada coerentes com o contrato atual. |
| Regressão geral | `npm test`: **230 testes aprovados**; TypeScript e lint sem erros | Aprovados como testes de execução/reprodução, não como atestado de conformidade integral das permissões. |

Os 1.023 conjuntos são os mesmos conjuntos possíveis exercitados em cada domínio;
não representam 3.069 combinações únicas. O subconjunto vazio adicional aparece
na matriz de rotas, e o visitante sem sessão é testado separadamente.

Os testes de auditoria identificados como `OBSERVED`/caracterização comprovam a
existência de um acesso atual. Eles podem passar reproduzindo um defeito. Portanto
“230 passaram” **não significa “não existe falha de autorização”**. Na correção,
esses testes devem ser convertidos em expectativas de negação/escopo desejado.

Não foi testado manualmente cada conjunto no navegador. A cobertura combinatória
foi automatizada em funções reais de servidor, navegação e requisições HTTP.
Também não é uma prova formal para toda entrada possível ou para todo cenário de
concorrência. Recursos de exemplo têm proprietários diferentes e são fictícios.

## Como repetir

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
# O HTTP utiliza o último build; reconstruir sempre que o produto mudar.
npm.cmd run build
node --import tsx scripts/permissions-http-audit.ts
```

Arquivos de reprodução:

- `tests/permissions-route-matrix.test.ts`
- `tests/permissions-community-audit.test.ts`
- `tests/permissions-activities-audit.test.ts`
- `tests/permissions-commerce-audit.test.ts`
- `scripts/permissions-http-audit.ts`

Os testes de domínio usam SQLite em memória/isolado. O script HTTP cria um banco
temporário independente e um processo Next local; não depende do banco da igreja,
não usa contas reais e não envia e-mails. A versão HTTP desta auditoria foi o
build existente da aplicação, sem alterações posteriores no código de produto.

## Ordem de correção

1. Limitar membros/familiares por responsabilidade ministerial e capacidade de
   cuidado necessária; reservar cadastro pastoral global a autorização explícita.
2. Modelar responsáveis por evento e impor o limite em todas as leituras e ações,
   inclusive tickets/inscrições. Preservar visualização pública separadamente.
3. Alinhar as ações de matrícula da UI às permissões do professor no servidor.
4. Formalizar aprovação, membresia e suspensão antes de mudar bloqueios pessoais.
5. Reexecutar matrizes, HTTP e regressão; só então publicar correções com backup.

Estado final: testes e relatório adicionados localmente; permissões de produção
e cadastros reais não foram alterados. As falhas PERM-01 e PERM-02 continuam
presentes até a implementação e publicação das correções.

## Correções posteriores
Consulte [resultado e limites da implementação](corrections-result-2026-12-11.md). Este relatório preserva os achados anteriores às correções.
