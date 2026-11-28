# Ledger — commerce

Autorizado: criar loja/eventos e empreendedores sem gateway; publicação imediata para
empreendedores verificados, escolhida pelo usuário. Separar conta de vínculo religioso.
Ruling: carrinho inclui produtos e participações; compra de visitante sem cadastro via
recibo com token, sem vincular conta existente pelo e-mail. Eventos pagos são reservas.
Ruling: verificação de pessoa pela administração; não há aprovação de cada negócio.
Estado: implementação concluída e validada localmente. Nenhum deploy/commit solicitado.

Entregas: loja pública, carrinho visitante/autenticado, recibo privado, estoque e
encomendas, gestão e retirada por código, modalidades de eventos e reservas,
verificação de vínculo/empreendedor, vitrine privada com publicação imediata,
integração da área do membro e navegação. Gateway de pagamento permanece adiado.

Verificação: 82 testes passaram; lint, tipos e build aprovados; 23 grupos HTTP
passaram com banco temporário. Backup local consistente criado. `/loja` respondeu
HTTP 200 no servidor local em 127.0.0.1:3000.

Revisão independente parcial encontrou contagem de reservas rotulada como
confirmações e fluxo de retirada indevido em pedidos somente de eventos. Ambos
corrigidos; o segundo ganhou teste de regressão observado falhar antes da correção.
A revisão independente foi interrompida por limite de uso da ferramenta.

Operação documentada em docs/loja-eventos-empreendedores.md.
