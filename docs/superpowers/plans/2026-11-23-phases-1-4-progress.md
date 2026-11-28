# Ledger — phases-1-4

Autorizado: executar fases 1–4, arquitetura a critério do implementador.
Ruling: branch feat/phases-1-4 no checkout atual para preservar servidor local e alterações do usuário; nenhum commit/push automático.
Ruling: serviços SQLite compartilhados são dependência das interfaces; contrato types.ts fixado antes de delegar.
Ruling: implementação separada por arquivos e revisão final independente conforme skill subagent-driven-development.
Status: iniciando testes e serviços; interfaces podem ser implementadas contra o contrato comum.

Fases 1–4 implementadas: SQLite transacional, sessões opacas, recuperação, CRUD membros,
famílias e células, CSV e auditoria; testes HTTP encontraram e corrigiram serialização
SQLite, formulários estáticos sem SSR e localização de src/proxy.ts. Revisão independente
corrigiu logout GET, revogação no momento da gravação, colunas CSV, redirects de proxy
e exclusão de backups. Build/lint/typecheck e 10 grupos HTTP passaram antes da alteração Google.
Backup local criado com integridade ok. Compose validado e primeira imagem Linux construída.

2026-11-24 — Nova instrução: Google signup/login e cadastro sem aprovação; é alteração
do escopo autorizado, preservando o objetivo fases1–4. Usuário não tem credenciais Google
e pediu documentação de configuração. Backend implementa OAuth/PKCE/nonce/state/JWT,
autoativação de membros comuns e migração; portal atualiza acesso e vínculo Google;
root adapta login/cadastro, env/docs, smoke e verificação final. A autorização de vínculos
de célula continua revisada pelo líder; papéis privilegiados continuam restritos.

Google concluído e revisão independente sem bloqueios: subject único, sem link por
email isolado, PKCE/state/nonce, JWT RS256/JWKS/audience/issuer/expiração; 28 testes
passaram incluindo transporte Google isolado. Cadastro comum imediato confirmado no
smoke HTTP com 10 grupos passando. Credenciais reais Google ausentes por escolha do
usuário: configuração e domínio split-DNS documentados em docs/google-login.md.
Build Next, typecheck e lint passaram. Tentativa final de reconstruir imagem Linux
não iniciou porque Docker Desktop Linux Engine foi desligado/ficou indisponível;
a imagem da etapa anterior havia construído. Arquivos finais devem ser reconstruídos
no servidor Linux de destino. Não houve deploy externo nem commit das alterações.

Task 1: complete — testes reais SQLite/auth/autorização/capacidade e migrações.
Task 2: complete — CRUD/CSV/auditoria e gestão de células/pedidos/expansão.
Task 3: complete — portal persistente e conexão Google, testes SSR.
Task 4: complete — sessão segura, recuperação, APIs, backup, Compose e documentação.
Task 5: complete — Google preparado, contas comuns imediatas, 28 testes, 10 grupos
HTTP e build aprovados; credenciais OAuth serão configuradas depois pelo usuário.
Ambiente de desenvolvimento reiniciado em http://localhost:3000 com .env.local.
Final review: revisão independente sem bloqueios, incluindo correções e OAuth.
