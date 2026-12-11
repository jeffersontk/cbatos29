# Resultado das correções — 11/12/2026

Implementação concluída no código. Publicação pendente por indisponibilidade da conexão Tailscale/SSH; nenhuma atualização desta entrega foi aplicada ao servidor.

## Permissões

| Item | Correção |
|---|---|
| PERM-01 | Liderança ministerial sem acesso ao cadastro pastoral global; vínculos operacionais permanecem no ministério. |
| PERM-02 | Eventos e inscrições/check-in gerenciados somente pelo responsável elegível ou admin. Revogação de papel tem efeito imediato. |
| PERM-03 | Professor responsável pode matricular na própria turma pela interface. |

Papéis continuam cumulativos, preservando os limites de cada recurso. Migração 15 adiciona autoria/responsável dos eventos. Eventos antigos sem responsável ficam sob gestão do admin, que pode atribuí-los. Aprovação antiga de funções não foi reinterpretada como suspensão de compras ou membresia.

## Fluxos

| Item | Implementação |
|---|---|
| UX01 | Diretórios públicos consultam células e turmas reais, com busca e paginação. |
| UX02 | Cadastro mostra vínculos reais de EBD/ministérios e encaminha à gestão específica. |
| UX03 | Evento selecionado acompanha a navegação até o catálogo. |
| UX04 | Agenda pessoal autenticada separada da pública. |
| UX05 | Aviso de alterações pendentes nos editores de membros, células, eventos e EBD. |
| UX06 | Repetição protegida do checkout recupera recibo sem duplicar pedido/estoque. |
| UX07 | Cancelamento de ingresso separado da preparação/retirada de produtos. |
| UX08 | Carrinho persistido localmente; validação final continua no servidor. |
| UX09 | Resumo pessoal com próximos compromissos e páginas próprias de Eventos/EBD. |
| UX10 | Navegação contextual de site, portal e gestão. |
| UX11 | Filtros, paginação e seleção preservados na URL nas listagens revisadas. |
| UX12 | Importação CSV com validação, prévia e confirmação antes de gravar. |
| UX13 | Onboarding lembra adiamento, conserva escolhas e oferece retomada. |
| UX14 | Elegibilidade informada antes da conclusão do onboarding. |
| UX15 | Página Minha participação reúne interesses e vínculos. |
| UX16 | EBD prioriza próximas aulas e separa histórico/canceladas. |
| UX17 | Matrícula pelo professor da turma. |
| UX18 | Chamada local em lote com gravação atômica e validação integral. |
| UX19 | Escalas próximas primeiro, com filtros e atalhos de pendências. |
| UX20 | Agenda abre evento, aula ou escala correspondente. |
| UX21 | Mensagens de validação e resultado próximas às ações revisadas. |
| UX22 | Destino seguro preservado entre login, cadastro e recuperação. |
| UX23 | Checkout encaminha ao recibo, com copiar/salvar acompanhamento. |
| UX24 | Prazo de encomenda atualizado periodicamente e ao retornar à aba. |
| UX25 | Restrições de participação/verificação com próximo passo contextual. |
| UX26 | Confirmação antes de remover comentários. |
| UX27 | Perfil informa configuração e vínculo Google reais. |
| UX28 | Rodapé e landing compartilham configuração institucional. |
| UX29 | Mostrar/ocultar senha acessível. |
| UX30 | Títulos H1 e estados Em breve sem indicadores fictícios. |

## Evidências

- `npm test`: 238 testes aprovados, zero falhas; inclui matrizes cumulativas de papéis e mutações próprias/alheias.
- `npm run lint`: aprovado.
- `npm run build`: aprovado, incluindo checagem TypeScript.
- `scripts/permissions-http-audit.ts`: 427 checagens HTTP, 19 cenários, aprovados.
- `npm run test:smoke`: 36 verificações HTTP aprovadas.
- Bancos temporários independentes; não foram inseridos mocks em produção.

A revisão automática de aprovação bloqueou iniciar a prévia local para a conferência visual. A interface nova não foi certificada visualmente em mobile/desktop; os testes acima não substituem essa inspeção nem testes reais do provedor Google/e-mail.

## Publicação

SSH em `100.121.83.15:22` retornou timeout; Tailscale local informou `NoState`. Restabelecer a conexão e executar a atualização autorizada com backup antes da migração. Conferir saúde, HTTPS, login e versão após o deploy. A revisão independente final também não foi concluída: os agentes anteriores atingiram o limite de uso; houve revisão e validação pelo agente principal.

## Publicação concluída — 11/12/2026
Conexão Tailscale restabelecida. Versão 1ca04ee publicada com sucesso pelo atualizar-site; backup prévio em /srv/apps/site-atos29/backups/data-2026-12-11_130246.tgz. Verificação HTTPS no domínio público aprovada, incluindo login/logout, APIs autenticadas, onboarding e páginas pessoais/administrativas. Esta atualização substitui a pendência de publicação registrada acima; a conferência visual e a revisão independente continuam com os limites descritos.

