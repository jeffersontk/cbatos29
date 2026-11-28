# Mobile first — implementação

**Objetivo:** conteúdo utilizável imediatamente no celular, com navegação recolhida,
indicadores legíveis e formulários acessíveis. Usuário autorizou decidir e executar.
**Arquitetura:** manter Next/React e identidade visual; reutilizar Sheet/Radix para
navegação acessível. Ajustar componentes compartilhados, sem alterar permissões.

- [x] Extrair navegação de gestão com painel móvel, fechar ao navegar, Escape e foco.
- [x] Simplificar cabeçalhos de gestão e membro; remover conteúdo técnico da sessão.
- [x] Indicadores com valor destacado e grade por espaço disponível, sem texto espremido.
- [x] Alvos de toque de 44px, campos com fonte 16px no celular, diálogos com rolagem.
- [x] Corrigir quebra de ações e textos longos; revisar loja e portal.
- [x] Verificar navegação e overflow a 360/393/768/1280/1440px; testar formulários.
- [x] Executar testes, lint, tipos e build; registrar evidências.

Escolha: painel lateral acionado por Menu em vez de barra inferior (dez módulos).
Breakpoints do dashboard dependem do espaço do conteúdo via grade auto-fit.
Não ocultar overflow globalmente: corrigir a origem das larguras excessivas.
Trabalhar no checkout atual para preservar mudanças locais existentes, sem commit.

## Validação concluída

- 82 testes e 23 grupos HTTP aprovados; lint, tipos e build aprovados.
- Navegador emulado a 360/393/768/1280/1440px: painel sem overflow horizontal.
- Conteúdo da gestão começa a 89px do topo no celular, sem menu empilhado antes dele.
- Menu fecha ao navegar e com Escape; foco retorna ao gatilho. Foco inicial no
  primeiro link, evitando selecionar Sair ao abrir.
- Membros em cartões no celular; tabela preservada a partir de 768px.
- Novo membro: diálogo com altura limitada, rolagem e campos de 16px.
- Portal, loja, gestão da loja, eventos, agenda e login conferidos em largura móvel.
- Revisão independente apontou conflito de padding responsivo no Card compartilhado.
  Padding original preservado; responsividade de espaçamento aplicada localmente.
- Não houve cobrança, alteração de dados de negócio nem implantação remota.

Limite da validação: tamanhos emulados no navegador desktop; ainda cabe homologar
teclado virtual e comportamento de Safari/Chrome em aparelhos físicos.

