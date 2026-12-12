# Diretrizes do projeto

- Toda criação ou alteração de telas e fluxos deve seguir **mobile first**, conforme preferência explícita do usuário. Começar pelo celular; ampliar para tablet e desktop. Conferir larguras de 320 e 393 px, alvos de toque de pelo menos 44 px e espaço para safe area/teclado. Evitar rolagem horizontal da página.
- O ambiente autenticado é um único `/portal`. Participação e gestão pertencem ao mesmo módulo; ações administrativas aparecem por capacidade. Não reintroduzir seletor de área ou portais separados por cargo.
- Papéis são cumulativos, mas não ampliam o escopo dos recursos. Preservar a autorização no servidor e os testes de acesso próprio/alheio.
- Desenho e compatibilidade de rotas: `docs/superpowers/specs/2026-12-11-unified-portal-design.md`.
