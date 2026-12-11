# Correções de permissões e fluxos — plano de execução

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Track each deliverable below.

**Goal:** Corrigir PERM-01–03 e UX01–30 com testes, preservando escopos cumulativos.
**Architecture:** Next.js/React/SQLite existentes; autorização no servidor por recurso, UI orientada pelas capacidades. Migrar eventos antigos para gestão somente administrativa até receberem responsável explícito. Novos eventos têm criador responsável; só admin altera responsáveis. Nenhuma autoseleção concede cargos ou membresia.
**Tech Stack:** Next.js 16, React 19, TypeScript, SQLite, Tailwind/Radix.
**Spec:** `docs/permissions-audit-2026-12-11.md`, `docs/ux-audit-2026-12-11.md`.

## Restrições e decisões

- Continuar sem integração de pagamento; preservar dados existentes e fazer backup no deploy.
- Aprovação de funções não será reinterpretada como suspensão/membresia; corrigir inconsistência do onboarding informando elegibilidade, sem bloquear compras válidas por hipótese.
- Liderança ministerial não acessa cadastro pastoral global; participantes operacionais ficam no módulo ministerial e dados mínimos. Cadastro geral fica com admin/gestão de células no escopo atual autorizado.
- Responsáveis de eventos precisam de capacidade de gestão de eventos e atribuição explícita. Revogação deve ter efeito imediato. Eventos legados sem atribuição ficam com admin.
- Não alterar arquivos externos de `deploy/cloudflare/` nem inserir mocks no servidor.

## Revisão de falhas prováveis

- Responsável removido, papel rebaixado e combinações não devem recuperar acesso por outro caminho/API.
- Falha de conexão após criar pedido deve recuperar o mesmo recibo sem duplicar estoque/ingresso nem expor pedido alheio.
- Voltar, fechar modal e navegar não devem descartar rascunhos silenciosamente.
- Diretórios, cadastro, matrícula e participação devem refletir o mesmo vínculo real.
- Celular com muitas opções, histórico e teclado deve manter ações e feedback acessíveis.

## Entregas

- [x] A — PERM-01/02, UX02: autorização de membros e eventos por responsabilidade; migração, capacidades de leitura/ação e regressão combinatória.
- [x] B — UX06/07/08/23/24/25/26(comércio): checkout recuperável, carrinho, prazo, recibo, cancelamento de ingresso e restrições acionáveis.
- [x] C — PERM-03, UX16/17/18/19/21(liderança): matrícula pelo professor, chamada em lote, hoje/histórico, filas de escalas e feedback próximo.
- [x] D — UX01/03/04/09/10/11/15/20/28/30: dados públicos reais, navegação por área, páginas pessoais, contexto/URL, participação e conteúdo institucional único.
- [x] E — UX05/12/13/14/21/22/26/27/29: proteção de rascunhos, prévia de importação, onboarding retomável, retorno da autenticação, Google contextual e mostrar senha.
- [ ] F — Converter testes de caracterização dos defeitos para testes da política correta; rodar testes completos, matrizes, HTTP, lint/build e validar interface mobile/desktop.
- [ ] G — Revisão independente, checklist UX01–30/PERM-01–03 com evidência, commit/push e deploy com backup; conferir HTTPS/login/fluxos após publicação.

Cada entrega: reproduzir falha → implementar → testar cenário próprio/alheio/falha → revisar. Os relatórios de auditoria são históricos; o checklist final registrará o resultado de cada item.

## Fechamento
Implementação A–E e verificações automatizadas concluídas. F mantém conferência visual pendente; G mantém revisão independente/publicação pendentes. Evidências: [resultado](../../corrections-result-2026-12-11.md).

