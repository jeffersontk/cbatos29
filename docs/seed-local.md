# Dados fictícios para teste local

Execute `npm run db:backup` e depois `npm run db:seed` na raiz do projeto.
O script carrega `.env.local` e usa `COMMUNITY_DB_PATH` ou `data/community.sqlite`.
Não é executado automaticamente ao abrir a aplicação. Ambiente production é recusado.

São adicionados 400 membros, 30 células e 8 ministérios, sem apagar registros
anteriores. Portanto o total pode ser maior se o banco já possui dados.
Identificadores estáveis com prefixo `mock-v1-` evitam duplicação nas reexecuções;
alterações feitas em registros existentes são preservadas.

Os nomes são combinações fictícias e os e-mails usam `demo.example.test`.
Não são cadastrados telefones nem senhas compartilhadas. Use o administrador
existente para navegar; as contas importadas não podem entrar sem ativar acesso.
Nenhuma mensagem é enviada pelo seed.

Cada célula tem 13 ou 14 membros, com capacidade de 20. Os primeiros 30
cadastros têm papel de líder de célula; os próximos 8 lideram ministérios.
São criadas as redes Azul, Amarela e Vermelha, com dez células em cada rede e
duas contas coordenadoras por rede. O membro 351 recebe `cells_general_leader`;
os membros 352 a 357 recebem `network_coordinator`. Das 30 células, 24 têm
uma segunda conta líder (membros 302 a 330, exceto cada quinto índice), já
pertencente à mesma célula; seis mantêm apenas o líder original. São 54 contas
com papel `cell_leader`. Nenhum casamento ou vínculo conjugal é criado:
as permissões pertencem às contas designadas para cada função.
A atualização `cell-hierarchy-v3` ocorre uma vez, inclusive em bancos já
semeados. Reexecuções preservam redes, papéis, coordenadores e lideranças editados.
Há também 400 vínculos de participantes distribuídos nos ministérios (50 em cada,
incluindo seu líder). Datas,
bairros, aniversários e status variam para testar busca, filtros e paginação.

Ministérios: Louvor, Recepção, Infantil, Jovens, Intercessão, Ação social,
Comunicação e Diaconia. Os IDs permitem identificar o conjunto de teste;
não há comando automático de exclusão. Para voltar ao estado anterior,
use o backup seguindo o guia de operação do projeto.

O seed inclui cinco turmas de EBD: Primeiros passos na fé, Fundamentos da fé
cristã, Panorama do Antigo Testamento, A vida e os ensinos de Jesus e Discipulado
e vida cristã. Cada turma tem um professor fictício com papel de professor da EBD,
sala, capacidade de 100 e 79 matrículas (395 no total). Os cinco professores não
são cadastrados como alunos. A complementação da versão anterior ocorre uma única
vez e mantém as 100 matrículas originais. Reexecuções não redefinem matrículas,
cancelamentos nem nomes editados. Não são criadas aulas nem presenças.

Os oito responsáveis possuem `ministry_leader` e gerenciam os participantes do
próprio ministério. Também podem criar eventos pelo módulo de eventos. Os cinco
professores possuem `ebd_teacher` e gerenciam as matrículas das próprias turmas.
O teste do seed consulta os dados com sessões desses responsáveis, valida a
criação de eventos pelos líderes e impede gestão de ministério alheio. Essas
sessões são geradas somente no banco isolado do teste, nunca no banco local.
