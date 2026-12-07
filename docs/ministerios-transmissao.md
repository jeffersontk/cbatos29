# Ministérios, subgrupos e transmissão

Uma pessoa pode acumular responsabilidades em vários ministérios e subgrupos.

| Responsabilidade | Acesso |
|---|---|
| Administrador | Configura vínculos, papéis e todas as áreas |
| Liderança geral dos ministérios | Cria e acompanha ministérios, designa lideranças e gerencia equipes e escalas |
| Líder do ministério | Organiza o ministério, admite integrantes, designa sublíder e organiza subgrupos e escalas |
| Sublíder do ministério | Organiza as escalas do ministério; não admite integrantes |
| Líder do subgrupo | Organiza somente as escalas de seus subgrupos |
| Integrante | Consulta suas participações e responde às próprias escalas |

O admin atribui o papel **Liderança geral dos ministérios** no cadastro do membro.
Em **Ministérios**, a liderança cria ou edita o ministério, seleciona responsável e
sublíder, integra os voluntários e organiza os subgrupos. Um integrante pode estar
em vários grupos. Para integrar um subgrupo, ele deve ter vínculo ativo no ministério.

## Cards, funções e encontros

`/dashboard/ministries` lista cards com o responsável atual. Cada card abre
`/dashboard/ministries/[id]`, reunindo equipe, subgrupos, cadastro de funções e escalas
somente do ministério escolhido. Acesso fora do escopo retorna página não encontrada.

A liderança cadastra as funções na seção **Funções do ministério**. Os formulários
de vínculo e escala utilizam esse catálogo; funções históricas permanecem nos
registros já existentes.

Ao criar escala, escolha data, voluntário, função e um ou mais encontros:

- EBD — 09:00;
- Culto da manhã — 10:45;
- Culto da tarde — 17:00;
- Culto da noite — 19:30.

Cada encontro selecionado gera uma escala independente, com confirmação própria.
A pessoa pode servir em encontros diferentes na mesma data. O sistema bloqueia
a mesma pessoa no mesmo encontro/data em ministérios diferentes. Se qualquer
item do lote conflitar, nenhuma escala do lote é criada. Duplicatas exatas dentro
do mesmo ministério também são rejeitadas. Edições e substituições permanecem
individuais, preservando horários e funções dos registros antigos.

## Gênesis — Transmissão

1. Cadastre ou selecione o ministério **Gênesis** e sua liderança.
2. Integre a equipe ao ministério e crie o subgrupo **Transmissão**, com seu líder.
3. Adicione os integrantes ao subgrupo.
4. Como admin, em **Personalizar site → Equipe responsável pelas transmissões**,
   selecione **Gênesis · Transmissão** e publique.

O dashboard dos integrantes ativos desse subgrupo passa a oferecer **Transmissão**.
Ali eles editam título, mensagem, link/iframe YouTube e últimos cultos, publicados
em `/assistir`. O administrador também mantém acesso. O editor do site contém
somente o vínculo da equipe; a operação diária fica no dashboard da transmissão.

Essa permissão utiliza o identificador do subgrupo, sem depender do nome ou de
uma função digitada. Retirar a pessoa do grupo, desativar seu vínculo ou arquivar
grupo/ministério revoga o acesso nas próximas requisições, inclusive sessões já abertas.
O acesso à transmissão não concede permissão para Pix, fotos ou outros dados do site.
Publicações concorrentes são protegidas pela revisão da configuração (conflito 409).

## Persistência e APIs

Migração 9 adiciona sublíder aos ministérios, subgrupos, seus integrantes e vínculo
de subgrupo nas escalas. Os vínculos existentes são preservados.

- `/api/activities`: `ministry.save`, `ministry.group.save`,
  `ministry.group.member`, `volunteer.save`, `assignment.save` e ações existentes.
- `/dashboard/transmission` e `/api/broadcast` GET/PUT: apenas operação das transmissões.
- `landing_settings.settings.broadcastGroupId`: grupo responsável, escolhido pelo admin.

Os serviços revalidam a sessão e o escopo atual no servidor. O portal pessoal
continua mostrando somente os dados e escalas do próprio integrante.


### Equipe e interessados

Os voluntários aparecem em tabela a partir de 768 px e em cards nos celulares, com a mesma paginação de 10, 25 ou 50 registros por página. Os controles permanecem visíveis mesmo em uma única página. O botão **Ver interessados**, no cabeçalho do resumo da equipe, abre um modal com a lista paginada e as ações de acompanhamento permitidas à liderança.

Nos formulários de vínculo e escala, a busca de membros aceita partes do nome e ignora acentos. O seletor de função oferece **Criar nova função…** à liderança com permissão para gerir pessoas. O modal acrescenta a função ao catálogo do ministério e a seleciona sem descartar os dados já preenchidos. A operação `ministry.role.create` valida a autorização, duplicidade e limite do catálogo no servidor.

Os subgrupos são apresentados em cards com nome, líder e total de integrantes. Ao abrir um card, um modal mostra os integrantes com suas funções e permite à liderança autorizada buscar e adicionar voluntários ativos do ministério. A lista de integrantes mantém paginação e subgrupos arquivados ficam sem ações de inclusão ou remoção.

A liderança geral dos ministérios herda os recursos do líder de ministério, incluindo cadastro de membros comuns e gestão de eventos. Nas equipes, gerencia integrantes, funções, subgrupos e escalas de todos os ministérios. Também pode criar ministérios, ação indisponível à liderança local. A herança não concede permissões administrativas nem dispensa o vínculo exigido para operar transmissões.
