# EBD: turmas, professores e materiais

Implementação local das ideias 2, 3, 5, 6 e 8 da revisão da EBD.

- Início com próxima aula e turmas do aluno/professor; catálogo secundário com busca.
- Página própria da turma em `/portal/ebd/[id]`, com aulas/chamada, alunos e materiais. Links antigos de gestão redirecionam preservando o contexto autorizado.
- Matrícula com busca de membros e indicação de vagas disponíveis.
- Biblioteca com busca, descrição, organização por aula ou materiais gerais, abertura em nova aba e download autenticado.
- Vários professores por turma. O administrador atribui a equipe; todos os professores vinculados podem gerenciar aulas, chamada, matrículas e materiais daquela turma. Remover um vínculo revoga esse acesso. Papéis acumulados não ampliam o escopo para turmas alheias.

## Persistência

A migração 19 adiciona o código numérico de presença de quatro dígitos. A migração 20 adiciona professores adicionais e metadados dos materiais. O professor responsável e os materiais antigos são preservados; materiais anteriores ficam na biblioteca geral.

A matrícula infantil por responsável e a política de cálculo de frequência permanecem fora desta entrega.

## Validação

283 testes aprovados, lint, verificação de tipos e build de produção concluídos. Testes cobrem professores adicionais, revogação, turmas alheias, arquivos restritos e migração de dados antigos.

Prévia estática dos componentes reais com dados fictícios conferida em 320 e 393 px, sem rolagem horizontal. O teste interativo isolado não foi realizado: a revisão automática bloqueou a inicialização do segundo servidor local, informando apenas bloqueio por política. Arquivos públicos temporários de prévia foram removidos.

Alterações mantidas localmente, sem publicação no servidor.
