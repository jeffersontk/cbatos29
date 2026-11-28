# Paginação das listas

Pedido: aplicar paginação às listas extensas, com prioridade à gestão de membros.
Decisão: paginação de apresentação sobre os snapshots autorizados existentes,
sem alterar APIs ou escopos. Busca/filtros ocorrem antes da paginação. Contagens,
seletores e edição continuam usando todos os registros. Não confundir esta entrega
com paginação SQL/API: redução de tráfego e consultas fica para evolução específica.

Componente compartilhado `PaginatedList<T>`: items, label, children(pageItems),
resetKey opcional, initialPageSize opcional (padrão10). Itens10/25/50, intervalo e
total, página atual/total, primeira/anterior/próxima/última, controles acessíveis.
Reiniciar ao mudar resultado/filtro/grupo, limitar página ao reduzir dados,
preservar formulários e seleção de registros. Controles em cima e abaixo quando
a lista precisar de paginação, com layout móvel e foco previsível.

- [x] Base compartilhada, testes e membros/células.
- [x] EBD, eventos, ministérios e agenda.
- [x] Loja, empreendedores e listas pessoais extensas.
- [x] Tipos/lint/testes/build e navegação real móvel/desktop.

Resultado: 98 testes, tipos, lint, build e 26 verificações HTTP aprovados.
Navegador: membros402 (10/25 registros e última página), busca em todos os dados,
reset após filtro e retorno ao filtro anterior, edição da última página,
ministérios50 e EBD79 com troca de página, mobile393 sem overflow.
Revisão corrigiu reset que restaurava página antiga e perda de rascunhos de
aulas, pedidos e expansão; escolhas de status de interesses também preservadas.
Lista pública de células usa o mesmo padrão via componente cliente separado.

Pedido adicional durante a execução: limpar bloco informativo da autenticação.
AuthShell agora usa a foto hero-worship.jpg da landing page no painel desktop;
textos promocionais e cards técnicos removidos. Login e cadastro mantêm formulário
prioritário no celular. Verificados desktop1440 e mobile393, sem mudança de acesso.

