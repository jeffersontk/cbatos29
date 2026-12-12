# Sessão renovável de 30 dias

**Solicitação:** sessão expira em 30 dias, com renovação por uso contínuo. Interpretação comunicada: 30 dias desde a última atividade autenticada, para todos os papéis e login Google/senha.

**Implementação:** mesma sessão opaca, persistida no SQLite. Uma política compartilhada de 2.592.000 segundos para banco/cookie. O proxy renova banco e cookie em navegação autenticada e APIs privadas, sem heartbeat. Consulta de sessão permanece sem efeitos colaterais. Renovação transacional nunca recupera sessão expirada, revogada ou de conta arquivada. Nenhuma migração necessária.

**Limites:** sem novo prazo absoluto adicional; sem lista de dispositivos ou rotação periódica do token nesta entrega. Logout/recuperação/revogação e permissões atuais permanecem válidos. APIs públicas, pré-carregamento, OPTIONS e solicitações de API de origem externa não renovam a sessão. Sessões antigas ainda válidas adotam o novo prazo ao acessar o portal; expiradas exigem login.

- [x] RED: testes de prazo inicial, renovação de cookie/banco, expiração após 30 dias sem uso, sessões antigas, dispositivos independentes e rejeição de revogados/arquivados.
- [x] GREEN: política em `src/lib/auth/session-policy.ts`, renovação em `src/lib/server/auth.ts`, cookie inicial em `src/lib/auth/server.ts` e proxy para APIs/navegação.
- [x] HTTP: verificar Set-Cookie de login e de API privada, público sem renovação, sessão vencida recebendo 401 e redirect no portal.
- [x] Suíte completa, lint/build, revisão e publicação com backup; conferir login/logout/portal em produção.

## Verificação
- 248 testes passaram; cinco regressões novas cobrem a janela renovável, exclusões, PUT dos editores, checkout autenticado e revogação.
- 772 checagens HTTP de acesso/renovação e 36 cenários de fluxo passaram em bancos temporários. Cookie inicial e renovado usam Max-Age=2592000; API vencida retorna 401 e portal retorna ao login.
- Lint e build aprovados. Revisão independente apontou renovação em PUT, corrigida com teste RED/GREEN e reconferida; sem outros achados importantes.
- Logout, reset de senha, arquivamento e permissões cumulativas continuam cobertos. Nenhuma alteração de dados reais ou seed.

## Publicação concluída
- Versão de aplicação 3f21797 publicada pelo atualizar-site; backup prévio: /srv/apps/site-atos29/backups/data-2026-12-12_113944.tgz.
- Conferência HTTPS no domínio público: cookie específico cb_atos29_session emitido e renovado com Max-Age=2592000; login/logout, onboarding e páginas do portal aprovados.
- Não foi necessário migrar esquema nem encerrar sessões válidas existentes. Sessões já vencidas continuam exigindo novo login.
