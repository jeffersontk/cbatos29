# Fases 5 a 8

Autorização: usuário pediu executar as próximas fases 5–8. Preservar fases1–4,
Google opcional, cadastro comum automático e destino Linux em rede local.
Manter Next/SQLite, migrações incrementais e sessão opaca revalidada na transação.
Não implementar pagamentos, comunicação externa ou loja nesta entrega.

EBD: admin cria/arquiva turmas, designa professores aprovados, limita capacidade;
professor edita somente suas turmas, agenda aulas e registra chamada de matriculados.
Membros matriculam/cancelam sua própria matrícula. Presença por código só durante
janela da aula (início menos 15min até fim), código individual da aula não público;
chamada manual do professor permite corrigir presença com histórico auditado.
Materiais são arquivos PDF/PNG/JPEG/TXT, até 10MiB, armazenados fora de public;
upload restrito ao professor responsável/admin e download apenas matriculados/gestores.
Não executar conteúdo enviado. Validar assinatura/tipo/nome e gerar nome interno UUID.

Ministérios: admin cria e designa líder; líder edita somente seus ministérios,
acompanha interesses, integra voluntários, monta/cancela escalas. Membro manifesta
interesse com disponibilidade e responde às próprias escalas, inclusive substituição.
Impedir escala sobreposta de uma pessoa e atribuir somente voluntário ativo integrado.
Transferência de responsável e papéis é privilégio admin. Arquivamento cancela futuras
escalas e impede novos interesses/inscrições; preservar histórico.

Eventos: gestão por papéis já autorizados no dashboard/events, criar rascunho/publicar,
agenda/local/capacidade, inscrições gratuitas, lista de espera FIFO, cancelamento,
confirmação individual e check-in por código. Alterar capacidade sem exceder ocupação;
cancelamento promove próximo elegível atomicamente; impedir duplicação/reutilização.
Pagamentos futuros: não exibir eventos pagos funcionais nesta fase.

Calendário: compromissos manuais admin, público/membros/privado, recorrência semanal
ou mensal com fim obrigatório (máximo um ano), filtros por data/categoria e agenda
derivada de eventos publicados, aulas ativas, escalas próprias. Não duplicar registros
gerados: edição na origem. Datas ISO com timezone explícito; interface America/Sao_Paulo.
Recorrência conserva horário local e não fabrica datas mensais inexistentes.
Aniversários opcionais somente para membros autenticados, mediante opção do titular;
não expor data de nascimento completa ou idade na agenda pública. Até 366 dias por consulta.

Todas as entradas e permissões são validadas no servidor. Membro comum não lê listas
de outros alunos/inscritos/escalas; professor/líder só recursos sob sua responsabilidade.
Páginas públicas leem somente metadados publicados, sem códigos ou identidades privadas.
Mudança de turma/evento/escala atualiza agenda derivada imediatamente. Listagens não
confiam nos papéis, contagens ou status fornecidos pelo cliente. Dados antigos demo dos
módulos5–8 deixam de ser apresentados como atuais; estado vazio explica a próxima ação.

Alternativas: reaproveitar arrays estáticos mantém simulação; adotar backend separado
adiciona infraestrutura sem benefício nesta fase. Expandir o serviço transacional atual
preserva implantação local e permite testes reais, com contratos em activities/types.ts.
