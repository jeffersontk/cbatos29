# Personalização da página inicial

Administradores acessam **Personalizar site** no painel, em `/dashboard/landing`.

É possível editar nome e subtítulo da igreja, título e texto Sobre, endereço,
horários, foto, descrição acessível, cor principal, rodapé e seção de doação.
Também há campos para o título e mensagem de abertura, apresentação da transmissão,
link ou iframe do YouTube e lista dos últimos cultos. A navegação pública contém
Home, Eventos, Assistir online, Sobre e Doação (quando habilitada).

A navegação Sobre e os botões de apresentação levam a `/sobre`, que reúne a
história, os valores apresentados pelos fundadores e a playlist fornecida pela
igreja. A home mostra somente o primeiro parágrafo do texto Sobre; a página
detalhada exibe o texto completo. O título, a apresentação, a foto e os contatos
continuam vindo deste painel. A síntese histórica e a playlist estão em
`src/lib/landing/history.ts`, sem transcrições brutas ou datas adicionais inferidas.

## Transmissões e gravações

A página pública `/assistir` incorpora a transmissão cadastrada e exibe até 12
gravações. Em **Assistir online**, cole o link do vídeo/live ou o iframe fornecido
pelo YouTube. O sistema extrai e valida o endereço, descarta HTML e permissões do
código colado e gera um iframe próprio no domínio youtube-nocookie.com.

Para os últimos cultos, informe uma linha por gravação, da mais recente para a mais
antiga, no formato `Título do culto | https://www.youtube.com/watch?v=ID_DO_VIDEO`.
Não há sincronização automática com o canal: essa lista é mantida pelo administrador,
sem necessidade de credenciais da API do YouTube. Campos vazios exibem uma
mensagem de disponibilidade futura, sem vídeos fictícios. O player depende das
permissões de incorporação do vídeo no YouTube.

## Publicação
A seção de doação pode ser ocultada e permite configurar mensagem, chave Pix e
beneficiário. A chave provisória `29.654.539/0001-46` é identificada como ilustrativa
e não oferece botão para copiar.

Use **Ver prévia** para conferir o conteúdo antes de publicar. **Salvar e publicar**
atualiza imediatamente a home. **Carregar versão publicada** descarta o rascunho
após confirmação. Sair por um link interno ou recarregar com alterações pendentes
exibe aviso. Se outro administrador salvar primeiro, o editor preserva seu
rascunho e pede recarregamento para resolver o conflito.

Escolha uma foto existente ou envie JPEG, PNG ou WebP de até 10 MB. O servidor
valida e converte a imagem para WebP, remove metadados e limita a dimensão a
4096 pixels. Enviar uma foto não a publica: ela só se torna pública ao salvar.
A cor deve ter contraste mínimo de 4,5 com branco.

Em **Aparência**, as áreas **Abertura da landing**, **Seção Sobre da landing** e
**Página Nossa história**, **Fundo da página de login** e **Painel lateral do login** têm fotos independentes. Cada uma oferece miniatura,
seleção de imagem padrão, upload e descrição acessível. A foto existente da abertura
é preservada; configurações antigas recebem padrões próprios para as outras áreas.
Uma imagem publicada permanece acessível enquanto for usada por qualquer área.
O bloco Sobre usa foto horizontal à direita com card sobreposto à esquerda; no
celular a foto aparece acima e o card tem uma pequena sobreposição vertical.

Configurações e fotos são persistidas no SQLite (`landing_settings` e
`landing_images`, migração 8), incluídas no backup do banco. Antes da primeira
publicação, os valores padrão podem usar `DONATION_PIX_KEY` e
`DONATION_PIX_BENEFICIARY`; depois, a configuração salva prevalece.

As APIs `/api/landing` (GET/PUT) e `/api/landing/image` (POST) exigem sessão
administrativa atual. A imagem publicada é servida em `/api/landing/image/[id]`;
imagens ainda em rascunho são acessíveis somente ao administrador.

Esta configuração vale para a landing page. Dados da loja e de outros módulos
continuam nos respectivos cadastros. Não há integração de pagamentos.
