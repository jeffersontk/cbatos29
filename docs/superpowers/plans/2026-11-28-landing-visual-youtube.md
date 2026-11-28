# Landing visual e transmissões

Direção autorizada: seguir imagens fornecidas e startertemplatecloud.com/g12,
com autonomia anterior para decisões de UX. Aplicar à aplicação Next existente.

- Hero fotográfico com fundo escuro, título expressivo e dois caminhos claros.
- Navegação Home, Eventos, Assistir online, Sobre, Doação; acesso à conta separado.
- Sobre com foto e informações úteis; bloco escuro de transmissão; eventos reais;
  doação com Pix provisório preservado. Sem números fictícios ou conteúdo extra.
- Página /assistir com iframe YouTube e últimos cultos cadastráveis no admin.
- Parser seguro de links/iframe; nunca renderizar HTML fornecido pelo admin.
- Compatibilidade com JSON já persistido por meio de defaults para novos campos.
- Validar parser, persistência e SSR/HTTP, lint, tipos, build, desktop e celular.

Decisões de implementação: manter identidade e cor configuradas da igreja, imagens
locais já disponíveis e SQLite existente; lista manual de até 12 cultos sem API
externa, canal ou vídeos inventados. Não alterar credenciais ou dados locais.
