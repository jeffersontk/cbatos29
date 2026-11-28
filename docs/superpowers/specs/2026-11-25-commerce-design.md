# Loja, eventos e empreendedores — sem integração de pagamento

Usuário autorizou criar módulos agora e adiar pagamentos. Eventos: gratuitos,
pagos abertos ao público e pagos exclusivos de membros reais da igreja. Conta ativa
na plataforma não comprova vínculo religioso. Novos campos churchMember e
entrepreneurVerified são atribuídos exclusivamente por admin, com auditoria. Todos
começam false, inclusive cadastros importados e Google. Verificação não muda papéis.

Escolha explícita do usuário: publicações imediatas para empreendedores verificados,
sem aprovação por anúncio. Membro da igreja visualiza vitrine; empreendedor com ambas
verificações cria/edita/publica seus próprios negócios. Admin pode arquivar publicações.
Mudança de vínculo religioso ou arquivamento remove exposição automaticamente. Nada
de aprovação do cadastro comum: ele permanece liberado como antes.

Loja pública e retirada na igreja. Visitantes podem comprar/encomendar sem se tornar
membros ou criar conta, informando nome, e-mail e telefone. Produtos com preço em
centavos, estoque, arquivo, categoria. Encomendas configuradas por responsável:
habilitação, regras, prazo de solicitação, capacidade, prazo em dias e quantidades
mínima/máxima. Regras versionadas aceitas explicitamente e copiadas no pedido junto
ao preço e previsão. Preço/total/status nunca vêm do cliente como autoridade.

Responsável da loja: novo papel store_manager, concedido somente pelo admin. Pode
gerir produtos, regras, pedidos e retirada, sem herdar gestão pastoral, financeira ou
de eventos. Admin tem gestão completa. Pedido requested/confirmed/preparing/ready/
collected/cancelled; recolhimento exige código. Estoque reservado atomicamente,
cancelamento restitui uma só vez. Encomenda usa capacidade própria. Idempotência por
requestId evita duplicar pedidos; repetição retorna conflito sem revelar recibos.

Eventos entram no mesmo carrinho, uma participação por pessoa/evento. Reservas
pagas não são tratadas como pagamento efetuado. Evento gratuito tem confirmação
imediata, pago fica reservado até validação manual da gestão. Compra exclusiva exige
sessão e churchMember atual, quantidade1 e participante titular. Visitante participa
de eventos públicos; nenhuma conta é vinculada silenciosamente só por e-mail.
Lotação conta inscrições legadas e bilhetes do comércio, sem dobrar vagas.
Alterar modalidade/preço com inscrições ativas é bloqueado. Check-in revalida vínculo
atual para evento exclusivo. Pedidos e bilhetes guardam histórico e códigos próprios.
Sem gateway, campos de cartão, comprovante de pagamento fictício ou status pago.

Recibo de visitante protegido por token aleatório cujo hash fica no banco. Link usa
fragmento /loja/pedido#token=...; consulta via header X-Order-Token, nunca ID previsível.
Membros veem próprios pedidos por sessão; gestão vê escopo autorizado. Catálogo não
expõe dados de compradores, códigos ou negócios privados. Escritas exigem Origin
válido, limites, transação e sessão revogável quando autenticada. Tokens não são
serializados em props públicas. URLs de negócios somente http/https; contatos são
campos próprios aceitos para exposição, sem reutilizar dados pastorais.

Abordagem: expandir serviços SQLite/Next existentes e reaproveitar eventos. Backend
separado exigiria infraestrutura nova; simular loja com arrays não atende pedidos reais.
As reservas permitem validar operação e preços agora; cobrança entra depois.
