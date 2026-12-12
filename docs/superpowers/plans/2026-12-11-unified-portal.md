# Portal único — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. A execução está autorizada pelo usuário; continuar sem novo checkpoint de aprovação.

**Goal:** Unificar participação e gestão em um portal mobile first.
**Architecture:** Registro puro de rotas legado/canônico, proxy com autorização antes do despacho, shell comum e abas por capacidade; reaproveitar páginas e APIs atuais.
**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind, Radix.
**Spec:** `docs/superpowers/specs/2026-12-11-unified-portal-design.md`.

## Restrições
- Não modificar política do servidor, dados reais, arquivos externos ou main.
- Não instalar dependências; usar a branch de release existente, sem mover o trabalho externo.
- Celular 320px primeiro, safe area e controles 44px; desktop adapta a mesma navegação.

## Atenção na revisão
- Cargo cumulativo/revogado e URLs diretas de gestão: mesma autorização do legado.
- Links profundos e filtros: preservar query/hash e identificadores sem loops.
- Membro sem vínculos: orientar participação sem inventar números ou cargos.
- Menu com muitos módulos: painel mobile rolável, foco, Escape e fechamento após navegar.
- Conteúdo existente não pode criar cabeçalhos/main duplicados ou esconder ações ao teclado abrir.

## Tarefas
- [x] 1. Testes RED para mapeamento de rotas, entrada comum, abas e combinações de capacidades em `tests/portal-navigation.test.ts`. Implementar `src/lib/portal/routes.ts`, navegação e integração com sessão/proxy. Verificar testes focados.
- [x] 2. Criar `src/components/portal/PortalShell.tsx`, módulos/abas e layout/dispatcher em `src/app/portal`. Converter frames pessoais e remover shell antigo duplicado. Testar markup e links de cada função.
- [x] 3. Atualizar links e início contextual; testar redirecionamentos antigos, deep links e as 1.024 combinações na matriz. Atualizar testes HTTP para rotas canônicas e legadas.
- [x] 4. Rodar suíte, lint/build e HTTP isolado. Inspecionar 320/393/1440px. Revisar diff de autorização, documentar evidências e publicar com backup, conforme autorização de deploy persistente.

## Registro
- Base: 6178230, branch codex/deploy-2026-12-07. 238 testes e build passaram na entrega imediatamente anterior.
- Decisão: executar no checkout atual, somente arquivos da tarefa; deploy/cloudflare continua externo e sem alterações.

- Implementação verificada: 243 testes, build e lint aprovados; 769 checagens HTTP de 19 combinações reais de contas e 36 verificações de fluxo aprovadas. A matriz cobre 1.024 subconjuntos e quatro estados de capacidades derivadas.
- Revisão independente: sem achados bloqueantes de autorização/rotas. Retorno de foco de Mais corrigido com SheetTrigger.
- RED/GREEN: mapeamento/entrada única inicialmente ausentes; perfil duplicava operações de célula e passou a mantê-las só no módulo.
- Cores e Roboto preservados; consulta UI UX Pro Max trouxe princípios de foco, toque e navegação aplicáveis. Sugestões de hero/marketing foram descartadas por não atenderem a um portal autenticado.
- Tailscale local retornou NoState durante a publicação; reconexão solicitada por tailscale up, sem alterações de ACL ou credenciais.

## Conferência e publicação
- Publicação inicial fda1749 concluída pelo atualizar-site com backup data-2026-12-11_235914.tgz; HTTPS, login/logout e páginas canônicas validados no domínio público.
- Conferência visual no navegador: início e menu em 393×852, gestão de células em 320×740 e início em 1440×900. Em 320px, documento e conteúdo mediram 305px (15px do scrollbar), sem overflow horizontal, e apenas um main.
- Escape fecha Mais e devolve foco ao acionador. Login abre /portal; /member?tab=family redireciona para /portal?tab=family. Onboarding foi apenas adiado na sessão; nenhum vínculo real alterado.
- Último refinamento: remover atalho Gerenciar minhas células duplicado, mantendo a aba Gerenciar. Regressão RED/GREEN, suíte 243/243, build e lint passaram novamente.
- Preferência permanente mobile first registrada em AGENTS.md. Google externo/e-mail e todas as combinações visuais de funções não foram reexecutados manualmente; permissões têm cobertura automatizada.
