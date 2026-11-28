# Fases 5 a 8 — uso e homologação

Estas fases substituem as prévias por registros reais. Não criam turmas, eventos
ou ministérios de exemplo automaticamente. O primeiro administrador configura a
operação e atribui papéis de professor/líder nos cadastros de membros.

## 5. EBD

1. Admin cria a turma, capacidade, sala, visibilidade e professor responsável.
2. Membro entra no portal e faz a matrícula. Confira a ocupação na gestão; outra
   matrícula deve falhar quando a turma estiver cheia.
3. Professor agenda uma aula com início/fim e libera o check-in quando apropriado.
   O código é exibido apenas ao responsável para informar aos alunos na aula.
4. Aluno matriculado informa o código dentro da janela; o professor acompanha a
   chamada e pode corrigir presença manualmente, mantendo auditoria.
5. Professor envia um PDF, imagem PNG/JPEG ou TXT UTF-8 de até 10 MiB. O aluno baixa
   pelo portal. Outro membro sem matrícula não deve baixar nem por URL direta.
6. Cancele a matrícula e confirme que o material deixa de ficar disponível para ela.

## 6. Ministérios e escalas

1. Admin cadastra o ministério e escolhe uma conta com papel de liderança.
2. Membro envia interesse com disponibilidade. A liderança conversa e integra.
3. Líder define função e estado ativo dos voluntários e agenda uma escala.
4. Voluntário confirma ou pede substituição pelo portal. Líder altera a pessoa
   escalada quando necessário; uma nova atribuição pede nova confirmação.
5. Tente sobrepor horários do mesmo voluntário e editar outro ministério sem o
   papel/atribuição necessários: o servidor deve rejeitar.

Desativar um voluntário ou arquivar a conta/ministério encerra o interesse associado.
Ao restaurar, o membro pode apresentar novo interesse, que será revisado novamente.
Professores/líderes de recursos ativos precisam ser substituídos antes de perderem
seus papéis ou terem a conta arquivada. Se o recurso já estiver arquivado, o admin pode
editar seu responsável antes de restaurá-lo.

## 7. Eventos gratuitos

1. Gestão cria rascunho, data/local/capacidade e publica como público ou para membros.
2. Inscreva duas contas em um evento de uma vaga. A segunda deve entrar na espera.
3. Cancele a primeira: a segunda passa a confirmada e recebe seu código no portal.
4. A gestão confere o código do participante e faz o check-in próximo ao evento.
5. Cancele o evento e confira que deixa de aparecer na agenda pública; o histórico
   individual permanece identificado como cancelado.

Cobrança, checkout e reembolso não estão incluídos nesta fase.

## 8. Calendário

1. Admin cria um culto público, uma reunião para membros e um compromisso privado.
2. Abra a página pública em janela sem login: somente atividades públicas aparecem.
3. Use filtros e altere datas nas origens para verificar atualização imediata da agenda.
4. Crie uma recorrência semanal e uma mensal com término. Meses que não têm o dia
   escolhido não recebem uma data artificial (por exemplo, dia 31 não vira dia 30).
5. Cada voluntário vê suas próprias escalas, sem as escalas privadas de outra conta.
6. No perfil, informe aniversário em AAAA-MM-DD e ative a opção da agenda. Confira
   o lembrete para membros autenticados, sem idade/data completa ou exposição pública.

Datas e formulários usam horários de São Paulo. Os filtros aceitam no máximo 366 dias
e recorrências têm duração limitada a um ano.

## Administração técnica

- `npm test`: serviços, limites, autorização, concorrência, datas, backups e interfaces.
- `npm run typecheck`, `npm run lint`, `npm run build`: verificação da aplicação.
- `npm run test:smoke`: servidor temporário com banco e arquivos temporários, testa
  HTTP real das fases 1 a 8 sem alterar os dados da igreja.
- `npm run db:backup`: pacote com banco e arquivos de materiais sob bloqueio de gravação.
  Copie o pacote completo para armazenamento protegido e valide uma restauração.
  O comando verifica a existência e o tamanho dos arquivos referenciados no banco;
  arquivos ausentes impedem o manifesto de conclusão. Pastas de materiais montadas
  por links são copiadas como bytes independentes, sem depender do caminho original.

Antes do uso da igreja, execute o roteiro com os professores/líderes no Linux de
destino. O processo local não instala nem publica automaticamente nesse servidor.
