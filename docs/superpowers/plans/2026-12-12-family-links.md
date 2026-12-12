# Família sem telefone obrigatório e vínculos confirmados

**Aprovado:** usuário pediu retirar telefone e facilitar vínculo com cadastro existente; escolheu solicitação com confirmação pela pessoa no portal. Prioridade mobile first.

**Fluxo:** Minha família oferece Adicionar familiar (sem conta, nome/parentesco e aniversário opcional) e Vincular cadastro existente (busca de nome, seleção, parentesco, solicitação). Destinatário aceita ou recusa; vínculo aceito aparece para ambos, com parentesco invertido. Remover vínculo nunca exclui conta. Administração pode solicitar no cadastro que já tem permissão de gerenciar; não confirma em nome do destinatário.

**Dados:** familiares sem conta continuam em family e mantêm regra atual de vagas. family_links é tabela separada com migration 16: id, memberId, relativeId, relationship, status pending/accepted/rejected/cancelled, requestedBy, createdAt, respondedAt. Não copiar registros members, não conceder cargos/dados privados nem alterar célula. Evitar par ativo duplicado em qualquer direção. Busca autenticada por nome com >=3 caracteres, até 10 resultados id/name, sem telefone/e-mail/endereço/aniversário; limitação por conta. Não retornar lista global no snapshot.

**Interfaces:** tipos e parentescos em src/lib/community/family-links.ts. Snapshot CommunitySnapshot.familyLinks?:CommunityFamilyLink[]. Ações family.link.request {memberId?,relativeId,relationship}, family.link.respond {id,accept}, family.link.remove {id}. POST /api/family/search recebe {query,memberId?}, responde {data:{candidates:FamilyCandidate[]}}. Consentimento exclusivo do relativeId; requestedBy apenas auditoria.

- [x] Backend: RED/GREEN telefone opcional, migração, busca limitada/privada, ações/escopo/consentimento/duplicação/células, snapshot, endpoint, testes e versão16.
- [x] UI: RED/GREEN remover telefone no portal/admin; seletor simples mobile para dependente ou existente; busca, seleção, parentesco, confirmação e solicitações recebidas/enviadas, desvincular. Proteção de rascunhos e feedback próximo. Nenhum dado pessoal adicional exposto.
- [x] Integração: suíte, lint/build, HTTP de pesquisa/consentimento entre duas contas, revisão independente, conferência mobile/desktop sem alterar vínculos reais.
- [x] Publicar na branch atual com backup anterior à migração; verificar HTTPS e login. Preservar deploy/cloudflare externo.

**Execução:** backend isolado em agente especializado e UI no agente principal, com contratos acima; arquivos sem sobreposição. Revisão da integração ao final.

## Evidências de integração
- 257 testes aprovados, lint e build aprovados; 772 checagens HTTP de acesso e 37 cenários de fluxo aprovados, incluindo busca privada, telefone ausente e consentimento exclusivo do destinatário.
- Revisão independente não apontou falhas de autorização, cópia de perfis ou vagas. Busca corrigida para não aceitar edição do nome durante uma requisição, com timeout de 10 segundos e estado reiniciado ao trocar titular.
- Início do portal avisa destinatários sobre solicitações pendentes; perfil permite atualizar solicitações manualmente. Sem polling em segundo plano.
- Código curto do próprio cadastro disponível em Minha família para distinguir homônimos na busca.

## Publicação e conferência
- Aplicação 5bae514 publicada com backup /srv/apps/site-atos29/backups/data-2026-12-12_120054.tgz antes da migração 16.
- Conferência visual: familiar sem telefone em 320px, busca/seleção de existente em 393px e duas opções no desktop 1440px. Sem overflow horizontal nas larguras verificadas.
- Em produção apenas login/logout, abertura de formulários e consulta de nomes; nenhuma solicitação ou familiar real criado. Confirmação entre contas e desvinculação verificadas em banco temporário pelo cenário HTTP 37.
- Busca em produção funcionou; dados de contato não aparecem nos resultados.
