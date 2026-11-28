# Loja, eventos e empreendedores

A loja está em `/loja`. Visitantes podem solicitar produtos e participações públicas
sem criar conta. Não há cobrança online nesta etapa: eventos pagos geram reservas
pendentes de confirmação manual. Confirmar um pedido não registra pagamento.

## Operação da loja

Administradores e usuários com o papel **Responsável pela loja** acessam
`/dashboard/store`. Cadastre produtos, preço e estoque. Para encomendas, configure
regras, prazo, capacidade, quantidade mínima/máxima e dias previstos de preparação.
O comprador precisa aceitar a versão atual das regras; o pedido preserva o texto
aceito mesmo quando o responsável altera as condições depois.

O pedido reserva estoque e vagas em uma transação. O cancelamento libera a reserva
uma única vez. Produtos passam por confirmação, preparação, disponibilidade e
retirada na igreja. A retirada exige o código apresentado pelo comprador. Pedidos
somente de eventos terminam na confirmação; a entrada ocorre pelo código do ingresso.

Visitantes devem guardar o link privado recebido ao concluir a solicitação. Seu
segredo fica no fragmento do link e a consulta usa um cabeçalho próprio. Usuários
autenticados também acompanham seus pedidos na área do membro. Não há envio
automático desse link por e-mail nesta versão.

Opcionalmente configure `STORE_PICKUP_LOCATION` no ambiente; sem essa variável,
a loja usa o endereço cadastrado da igreja. Reinicie a aplicação após mudar o ambiente.

## Eventos e vínculo com a igreja

Em `/dashboard/events`, escolha evento gratuito, pago público ou pago exclusivo
para membros reconhecidos da igreja. O cadastro na plataforma não concede esse
vínculo. Um administrador confirma o vínculo no cadastro da pessoa em
`/dashboard/members`. Eventos exclusivos exigem autenticação e vínculo confirmado
na reserva, na confirmação e no check-in.

As participações da loja e as inscrições existentes compartilham a lotação.
Ingressos pagos ficam reservados até a confirmação manual do pedido. A equipe
consulta os participantes e registra entradas na gestão do evento.

## Portal do empreendedor

Um administrador confirma separadamente o vínculo com a igreja e a verificação
como empreendedor. Em `/empreendedores`, essas pessoas podem criar rascunhos,
publicar imediatamente, editar e arquivar seus negócios. Não há aprovação de cada
publicação. A vitrine e os contatos publicados ficam visíveis aos membros com
vínculo confirmado; o catálogo público da loja não expõe esses dados.

A administração pode arquivar publicações em `/dashboard/entrepreneurs`. A perda
da verificação bloqueia novas publicações e alterações; o proprietário ainda pode
consultar os próprios registros. Cada responsável escolhe os contatos comerciais
que deseja divulgar.

## Próxima etapa

Integração de pagamento, conciliação automática, estorno e notificações de compra
ficam para uma etapa posterior. A implantação no servidor Linux segue
[o guia de operação](servidor-linux.md).
