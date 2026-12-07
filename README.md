# CB Atos 29

Plataforma Next.js para a comunidade, com autenticação, membros, portal pessoal,
famílias, redes e células, EBD, ministérios/escalas, eventos, agenda, loja com
retirada e vitrine de empreendedores. Pagamentos online, comunicação segmentada
e financeiro permanecem como entregas futuras.

## Documentação do projeto

Comece pela [visão geral da plataforma](docs/visao-geral.md), consolidada em 28/11/2026.

- [Arquitetura e implantação](docs/arquitetura.md).
- [Requisitos funcionais e papéis](docs/requisitos-funcionais.md).
- [Requisitos não funcionais e limites operacionais](docs/requisitos-nao-funcionais.md).
- [Seed para teste local](docs/seed-local.md).

## Desenvolvimento local

Requisitos: Node.js 24.12+ (linha 24), npm e disco local gravável.

1. Execute `npm ci`.
2. Copie `.env.example` para `.env.local`.
3. Preencha `ADMIN_EMAIL`, `ADMIN_NAME` e `ADMIN_PASSWORD` (10–128 caracteres).
4. Execute `npm run db:bootstrap` para criar o primeiro administrador.
5. Execute `npm run dev` e abra http://localhost:3000.

O bootstrap é explícito e idempotente: não altera a senha de uma conta já criada.
Não há senha padrão, seed automático ou acesso por telefone. O banco é criado e
migrado automaticamente em `data/community.sqlite`. Dados e segredos são ignorados
pelo Git. O administrador pode acessar `/dashboard` e `/member`.

## Fluxos disponíveis

- Cadastro público libera o acesso imediatamente como membro comum. A pessoa pode
  editar o perfil, cadastrar familiares e solicitar célula sem aprovação de cadastro.
  A liderança continua revisando solicitações de vínculo com a célula.
- Administração cadastra, edita e arquiva/restaura membros. Busca e filtros incluem
  status pastoral e arquivo. Apenas admin altera papéis de gestão.
- CSV aceita vírgula/ponto e vírgula, campos entre aspas e cabeçalhos do modelo
  disponível na tela. São permitidas até 2.000 linhas/1 MiB. A validação do servidor
  preserva linhas válidas e retorna erros por linha, sem duplicar e-mails.
- Membro cadastrado/importado ativa seu acesso em `/auth/forgot-password` pelo e-mail.
- Perfil próprio permite editar nome, telefone, bairro e aniversário. Alteração de
  e-mail aguarda revisão administrativa e mantém o login anterior até a aprovação.
  Aprovar a mudança revoga sessões e links antigos.
- Familiares podem ser adicionados, editados e excluídos pelo titular ou gestor
  autorizado. Vínculo familiar ocupa vaga na célula do titular.
- Admin/liderança geral organizam redes e suas coordenações. Cada rede pode ter
  duas contas coordenadoras, e cada célula uma ou duas contas líderes. Coordenadores
  administram suas redes e líderes locais suas células. Transferências exigem
  gestão de origem e destino; somente aprovação altera o vínculo solicitado.
- Lotação inclui membros e familiares vinculados. Operações transacionais impedem
  exceder capacidade, inclusive em aprovações simultâneas. Arquivar membro remove
  vínculos; arquivar célula exige transferir os participantes.
- Pedidos de novas células registram bairro, interessados, possível líder e status.
- Alterações de gestão são auditadas; acesso à API requer sessão e mutações exigem
  origem autorizada.

## Ensino, eventos, serviço e agenda — fases 5 a 8

- Admin cadastra turmas e designa professores aprovados. Professores editam suas
  turmas, agendam/cancelam aulas e registram/corrigem presença dos seus alunos.
- Membros se matriculam pelo portal com limite de vagas. A administração também
  pode incluir cadastros na turma; o professor não recebe um diretório global.
- O código da aula aparece somente para professor/admin. O aluno matriculado usa
  o código informado na aula, entre 15 minutos antes do início e o fim da aula,
  quando o professor abre o check-in. A frequência usa os registros reais.
- Materiais privados aceitam PDF, PNG, JPEG e TXT UTF-8, até 10 MiB. Upload é restrito
  à turma do professor/admin e download a matriculados ativos e responsáveis.
  Os arquivos ficam em `ACTIVITY_MATERIALS_DIR` (padrão `data/materials`), fora de public.
- Admin cadastra ministérios e designa líderes. O líder gerencia sua própria equipe,
  revisa interesses, integra voluntários, atribui/cancela escalas e trata substituições.
  O membro confirma participação ou pede substituição no portal. Horários sobrepostos
  para o mesmo voluntário são bloqueados no servidor.
- Eventos gratuitos podem ser rascunhos ou publicados. A inscrição gera confirmação
  individual ou lista de espera. Cancelar uma vaga promove o próximo membro elegível
  em ordem de inscrição; a lotação é protegida em transações. Check-in é feito pela
  gestão com o código do participante, de uma hora antes do início até o fim do evento.
- O calendário deriva atividades dos módulos e permite compromissos manuais com
  visibilidade pública, para membros ou privada. Somente admin edita compromissos
  manuais. Recorrência semanal/mensal tem data final, limitada a um ano; dias mensais
  inexistentes são omitidos. Horários são exibidos em America/Sao_Paulo.
- A agenda pública não inclui escalas pessoais, códigos, inscritos ou aniversários.
  O titular pode optar por mostrar seu aniversário apenas aos membros autenticados,
  informando a data no perfil em AAAA-MM-DD. A agenda não mostra idade nem ano de nascimento.
- Consultas de agenda aceitam no máximo 366 dias. Use filtros de período, categoria
  e origem. Itens derivados são alterados no módulo de origem, sem cópias divergentes.

Detalhes e roteiro de homologação: [Fases 5 a 8](docs/fases-5-8.md).

## Papéis e visibilidade

Admin gerencia toda a comunidade. Líderes/sublíderes de ministério gerenciam
cadastros comuns, sem alterar papéis ou contas privilegiadas. Líder de célula vê
seu grupo e solicitações destinadas a ele, podendo revisar vínculos e cuidar dos
cadastros comuns sob sua responsabilidade. Professor possui as permissões de
navegação existentes, sem ganhar gestão de membros/células.

Liderança geral acompanha todas as redes/células e coordenadores acompanham somente
as redes atribuídas. Papéis se acumulam; casar ou cadastrar um familiar não concede
acesso de gestão. Vínculo reconhecido com a igreja é separado da conta e dos papéis.
Consulte a matriz completa nos requisitos funcionais e o guia da hierarquia.

O portal pessoal usa um escopo separado mesmo para quem também é líder. O
servidor consulta o papel atual no banco a cada operação. O cookie contém somente
um token aleatório; seu hash fica no banco. Sessão dura 8h. Logout, arquivamento e
redefinição de senha revogam o acesso. Senhas usam scrypt com salt individual.

## Recuperação e ativação por e-mail

Cadastro e login com Google são opcionais; veja [Configurar Google](docs/google-login.md).
O botão fica indisponível até configurar o cliente OAuth. Não há aprovação manual
para contas criadas com Google. Para conectar um cadastro existente, primeiro entre
pelo método original e use a opção de conexão no perfil, evitando vinculação insegura
apenas por coincidência de endereço de e-mail.

Em desenvolvimento, os links são gravados na caixa local privada
`data/mail-outbox`. Execute `npm run mail:list` para ler os links e abra o mais
recente do destinatário. Eles expiram em 30 minutos e são de uso único. Não
compartilhe os arquivos: eles permitem redefinir senhas.

A resposta da página é neutra para e-mails existentes ou inexistentes. Solicitações
repetidas são limitadas; cinco falhas de login bloqueiam novas tentativas por
15 minutos. A entrega com erro invalida o token gerado.

Produção exige `APP_BASE_URL=https://seu-dominio` e `MAIL_WEBHOOK_URL` HTTPS para um
adaptador confiável de e-mail. A aplicação envia POST JSON
`{to, subject, url, text}`; `MAIL_WEBHOOK_TOKEN` opcional é enviado como
`Authorization: Bearer ...`. Configure o adaptador no seu provedor. A caixa local
fica desabilitada em produção. Falhas de entrega são registradas no servidor sem
expor o link ao navegador.

## Verificação

```text
npm test
npm run typecheck
npm run lint
npm run build
npm run test:smoke
```

Os testes de serviço usam bancos temporários, verificando persistência, expiração,
revogação, isolamento de dados, importação, mudança de e-mail, capacidade e
concorrência. O smoke exige build concluído; inicia um servidor de produção em
porta livre, usa banco temporário e verifica APIs e formulários reais. Nenhum dos
dois usa ou limpa o banco local da igreja.

## Operação e backup

O destino é um servidor Linux na rede local. A configuração Docker Compose com
HTTPS interno, reinício automático e volumes está em [Servidor Linux](docs/servidor-linux.md).

Esta implementação usa SQLite via `node:sqlite`. A hospedagem deve executar
**uma instância Node com disco persistente**. Não implante este banco em filesystem
efêmero de funções serverless, múltiplas réplicas ou volume de rede compartilhado.
Para essa arquitetura de hospedagem, planeje migrar para PostgreSQL.

Execute `npm run db:backup` para criar um pacote consistente em `data/backups`, com
`community.sqlite`, pasta `materials` e `manifest.json` completo. A cópia mantém um
bloqueio de gravação durante o snapshot e a cópia dos materiais; agende-a em horário
de menor uso para evitar esperas nas alterações. Proteja e copie o pacote inteiro
para outro local. Para restaurar: pare o app, preserve os dados atuais, restaure banco
e materiais do mesmo pacote sem misturar WAL/SHM antigos e reinicie. Confira
`complete: true` no manifesto e valide a restauração em ambiente separado.

Antes de publicar, configure domínio, entrega de e-mail, segredos e backups reais.
A validação local não substitui a homologação da equipe da igreja.

## Referências técnicas

- [Operação da loja, eventos e portal do empreendedor](docs/loja-eventos-empreendedores.md).
- [Hierarquia e gestão das redes de células](docs/hierarquia-celulas.md).

- [Next.js 16 Proxy](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [SQLite no Node.js 24](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)
- Desenho e plano de execução: `docs/superpowers/`.

Personalização da home: administradores acessam /dashboard/landing. Guia: [Personalização da landing](docs/personalizacao-landing.md).

Hierarquia dos ministérios, subgrupos e equipe de transmissão: [guia de configuração](docs/ministerios-transmissao.md).
