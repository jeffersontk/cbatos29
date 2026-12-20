# Revisão do módulo de EBD

## Escopo e evidências

Revisão do código de aluno, professor e administrador, das regras no servidor e dos testes existentes. Nenhuma alteração funcional ou de produção foi realizada. A revisão não inclui uma nova sessão visual no navegador nem testes com usuários reais.

Executados `ebd-leadership.test.ts`, `permissions-activities-audit.test.ts`, `member-activities.test.ts` e `activities-ui.test.ts`: **40 testes passaram**, incluindo a comparação de **1.023 combinações de papéis** no escopo de atividades. Isso sustenta os cenários cobertos; não significa que todo fluxo ou dispositivo esteja validado.

## O que já existe

- Administrador cria turmas, define professor, capacidade, sala e visibilidade, arquiva e restaura.
- Professor edita sua turma, organiza aulas, matricula e remove alunos, registra chamada e gerencia materiais.
- Aluno consulta turmas, faz/cancela matrícula, consulta aulas e seus registros de presença e baixa materiais das turmas em que está matriculado.
- Confirmação de presença por código funciona na janela de 15 minutos antes do início até o término; o servidor valida matrícula e impede repetição.
- Gestão de chamada possui rascunho, salvamento em lote e proteção contra descarte em partes do fluxo. Não é necessário recriar essas proteções.

## Permissões observadas

| Perfil | Consulta / participação | Administração |
|---|---|---|
| Visitante sem login | Metadados públicos de atividades conforme a visibilidade; a página pessoal da EBD exige login | Nenhuma |
| Usuário ativo comum | Turmas visíveis, própria matrícula e presença; materiais conforme matrícula ativa | Não administra turma, alunos ou chamada |
| Professor | Participação pessoal pelo modo de membro | Somente turmas de que é responsável |
| Líder de célula ou ministério | Participação pessoal | O cargo isolado não concede gestão de EBD |
| Professor com outro cargo | Soma de capacidades de cada cargo | O outro cargo não amplia as turmas gerenciadas |
| Administrador | Visão geral | Todas as turmas; criação, atribuição de professor e arquivamento |

O servidor verifica o responsável em `src/lib/server/activities/shared.ts:24` e `src/lib/server/activities/ebd.ts:20`. O snapshot omite o código de chamada fora da gestão autorizada (`src/lib/server/activities/snapshot.ts:86`). O download verifica professor responsável ou matrícula ativa, além de bloquear turma arquivada e arquivo removido (`src/lib/server/activities/materials.ts`, função `downloadMaterial`). Não foi identificado novo desvio de escopo nos testes executados.

## Achados priorizados

### 1. Frequência sem período individual de matrícula — alta

`src/components/member/MemberEbdClass.tsx:15` usa todas as aulas já iniciadas da turma como denominador. A matrícula não guarda data de início nem intervalos de participação (`src/lib/server/activities/schema.ts:6`). Um aluno que entra depois das primeiras aulas pode aparecer com frequência reduzida pelas aulas anteriores ao seu ingresso. A aula que acabou de começar também já entra no cálculo.

Proposta: definir a política de frequência e registrar períodos de matrícula, inclusive rematrícula; calcular somente aulas elegíveis encerradas. Não inferir retroativamente datas que o banco não possui. Para o histórico atual, indicar a limitação ou adotar uma regra de migração explicitamente definida.

### 2. Professor e aluno usam indicadores diferentes — alta

`src/components/activities/EbdManagementClient.tsx:148` mede presenças entre registros de chamada. O aluno mede presenças entre aulas iniciadas. Uma chamada incompleta pode mostrar um percentual alto na gestão e baixo para o aluno. A descrição do KPI explica sua base, mas os dois números não são comparáveis.

Proposta: separar **cobertura da chamada** e **frequência**, com período e denominador claros. Não apresentar ausência de registro como falta confirmada.

### 3. Gestão inteira dentro de um modal — alta

`src/components/activities/EbdManagementClient.tsx:191` concentra edição, aulas, matrícula, chamada e materiais num modal rolável. Isso aumenta profundidade e dificulta manter contexto no celular.

Proposta: página da turma com identidade, próxima aula e ações por capacidade. Modal somente para ações curtas. Preservar `/portal` como ambiente único e as verificações do servidor.

### 4. Próxima aula não lidera a tela — alta

`src/components/member/MemberActivitiesClient.tsx:123` apresenta todas as turmas ativas em uma lista paginada. `src/components/member/MemberEbdClass.tsx:12` ordena aulas do início para o fim; com histórico longo, a próxima aula pode ficar em outra página.

Proposta: **Minha próxima aula** e **Minhas turmas** primeiro; **Explorar turmas** depois. No detalhe, separar próximas aulas e histórico. Para professor, priorizar **Fazer chamada** e **Preparar próxima aula**.

### 5. Status de chamada pode parecer disponível fora do horário — média

`src/components/activities/EbdClassWorkbench.tsx:222` mostra “Código habilitado” a partir da configuração, sem distinguir janela de horário. O servidor corretamente continua bloqueando check-in fora da janela.

Proposta: mostrar “Abre às…”, “Presença aberta” e “Encerrada”, distinguindo configuração de disponibilidade real. Oferecer revalidação do estado e mensagem clara quando outro usuário fechar a chamada.

### 6. Consulta não é atualizada só porque o relógio muda — média

`src/components/member/MemberEbdDetailsClient.tsx` atualiza `now` a cada 30 segundos, mas isso não recarrega novas aulas, materiais ou alterações de chamada. O backend continua validando ações, porém a tela pode estar desatualizada.

Proposta: atualizar ao retornar à tela e disponibilizar revalidação manual; avaliar atualização periódica apenas enquanto a aula estiver próxima ou em andamento. Proteger rascunhos operacionais contra atualização destrutiva.

### 7. Matrícula de aluno usa select longo — média

`src/components/activities/EbdClassWorkbench.tsx:49` renderiza candidatos em select nativo. Com centenas de membros, localizar uma pessoa é trabalhoso.

Proposta: busca por nome com resultados limitados e identificação suficiente para homônimos, sem expor contatos desnecessários. Exibir capacidade restante junto à ação.

### 8. Materiais e próxima aula competem com histórico — média

`src/components/member/MemberEbdClass.tsx:36` coloca frequência e lista de aulas antes dos materiais.

Proposta: “Material da próxima aula” e “Todos os materiais” com acesso direto, organização por aula quando houver associação e descrição do arquivo. Hoje os materiais pertencem à turma, não a uma aula específica; a associação seria uma nova funcionalidade.

### 9. Abas operacionais não sobrevivem ao recarregamento — média

`src/components/activities/EbdClassWorkbench.tsx:324` mantém a aba em `useState`. A turma e a aula já têm parâmetros na URL, mas Matrículas/Materiais voltam à aba padrão.

Proposta: preservar a seção na URL e respeitar voltar/recarregar, mantendo as confirmações existentes para rascunhos não salvos.

### 10. KPIs vêm antes das turmas — média

`src/components/activities/EbdManagementClient.tsx:145` ocupa o primeiro trecho com três indicadores. Para professor com uma turma, isso adia a tarefa principal.

Proposta: próxima aula e turma sob responsabilidade primeiro. Resumo global compacto para administrador, com período e ação associada.

### 11. Hierarquia de ações do aluno — média

`src/components/member/MemberEbdClass.tsx:33` mostra cancelar matrícula no detalhe ao lado de outras ações, enquanto `MemberEbdDetailsClient.tsx` usa título genérico “Detalhes da turma”.

Proposta: nome da turma como título principal, professor/sala logo abaixo, botão primário contextual; cancelamento numa seção secundária com confirmação. Evitar repetir o mesmo título em várias caixas.

### 12. Crianças e múltiplos professores: limitações do modelo — decisão funcional

O modelo atual liga uma matrícula a `members.id` e uma turma a um único `teacherId`. Dependentes familiares sem cadastro de membro não se tornam alunos automaticamente; não há vínculo de professores auxiliares por turma.

Proposta: definir se a EBD infantil terá matrícula por responsável e se a turma precisa de vários professores. Isso exige requisitos e regras próprias, não apenas ajuste visual. O vínculo familiar não deve conceder acesso irrestrito a dados de outra pessoa.

## Fluxo recomendado

**Aluno:** EBD → próxima aula / minhas turmas → turma → confirmar presença na janela permitida, consultar material e histórico. Catálogo de outras turmas em uma área secundária.

**Professor:** EBD → minhas turmas e próxima aula → Fazer chamada → conferir alterações → salvar. Matrículas, planejamento e materiais no contexto da turma. Sem acesso administrativo a turmas alheias.

**Administrador:** EBD → turmas e pendências → criar/atribuir responsáveis → acompanhar cobertura de chamada e frequência por período. Manter visão global sem impor essa densidade a professor ou aluno.

## Ordem sugerida

1. Definir política e histórico de frequência antes de usar o percentual como indicador oficial.
2. Reorganizar início da EBD e página da turma, com professor e aluno no mesmo módulo e ações por capacidade.
3. Simplificar chamada e busca de alunos, preservar URLs e revalidar disponibilidade.
4. Organizar materiais; decidir separadamente EBD infantil e professores auxiliares.

Na implementação, conferir 320 e 393 px, teclado aberto, temas claro/escuro e navegação por teclado. Manter testes de turma própria/alheia, código não exposto, materiais restritos e cargos acumulados.
