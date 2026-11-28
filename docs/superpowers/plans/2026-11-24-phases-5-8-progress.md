# Ledger — phases-5-8

Autorizado: executar fases 5–8, preservando fases1–4 e alteração Google/cadastro imediato.
Ruling: manter branch/check-out existente e alterações não commitadas do usuário.
Ruling: contratos definidos antes de delegar backend e interfaces para evitar divergência.
Ruling: arquivos ficam no diretório privado data/materials e precisam acompanhar backups.
Implementação concluída: serviços transacionais, interfaces de gestão, portal do membro,
agenda pública e materiais privados substituem as prévias das fases 5–8.

2026-11-25 — Retomada após interrupção. Foram reproduzidas as falhas da revisão em
testes reais antes das correções: rascunho acessível por ex-inscrito, interesse sem
edição de disponibilidade, estados integrados inativos após arquivo/restauração,
privatização de compromisso de outro admin, liderança órfã após remover papel,
frequência acima de 100% e backup completo com arquivos ausentes.

Correções: snapshot exclui rascunhos de históricos; disponibilidade preserva etapa
da conversa; migrações incrementais v4/v5 corrigem trigger e estados legados; arquivo
de ministério encerra vínculos/interesses e escalas futuras. Lideranças de recursos
ativos precisam ser reatribuídas antes de arquivamento/rebaixamento. Admin pode
editar o responsável do recurso arquivado para restaurá-lo de forma válida.
Calendário privado preserva o proprietário; presença manual não é sobrescrita pelo
aluno e frequência usa somente aulas iniciadas.

As cinco páginas de atividades passam token bruto exclusivamente no servidor e o
snapshot valida a sessão dentro da transação de leitura. Backup valida banco em
leitura e todos os bytes de materiais vivos antes do manifesto; copia arquivos
independentes mesmo se a pasta de origem é um link/junction. Não copia órfãos/deletados.

Verificação: npm test 60/60; npm run typecheck; npm run lint; npm run build;
npm run test:smoke 16/16 verificações HTTP reais com banco/arquivos temporários.
Revisão independente realizada; as duas correções finais foram reconferidas pelo
revisor com testes isolados aprovados e sem bloqueios restantes nesses pontos.
Backup completo do banco local criado antes do reinício; ambiente de desenvolvimento
reiniciado em http://localhost:3000. Homologação com a equipe da igreja permanece no
roteiro docs/fases-5-8.md; não equivale a deploy no servidor Linux de destino.
Nenhum commit, merge ou deploy no Linux foi feito nesta execução.
