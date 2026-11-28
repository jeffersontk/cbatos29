# Requisitos não funcionais da plataforma CB Atos 29

Referência: 28/11/2026. Esta especificação distingue os controles existentes das
condições operacionais e metas ainda não definidas. "Implementado" não significa
certificação de segurança, acessibilidade, conformidade ou disponibilidade.

## Segurança e privacidade

| ID | Requisito | Situação e verificação |
|---|---|---|
| RNF-001 | Senhas não armazenadas em texto puro | `scrypt` e salt individual; comprimento de 10 a 128 caracteres; testes de autenticação |
| RNF-002 | Sessão privada, revogável e temporária | Token opaco, hash persistido, cookie HttpOnly/SameSite e Secure em produção; expiração em 8h |
| RNF-003 | Autorização no servidor por papel e atribuição | Testes de API/serviço cobrem escopo próprio, rede, turma, ministério e acúmulo de funções |
| RNF-004 | Restringir mutações à origem e conteúdo esperados | APIs privadas validam Origin, tipo e limites do corpo; proteção de rota não substitui essas verificações |
| RNF-005 | Limitar tentativas de acesso e recuperação | Cinco falhas de login por identificador em 15min; recuperação com resposta neutra, uso único e expiração de 30min; não é proteção abrangente contra DDoS |
| RNF-006 | Não publicar arquivos ou segredos privados | Materiais fora de public; tokens/senhas somente no servidor; dados e env ignorados pelo Git |
| RNF-007 | Separar dado público, pessoal e gerencial | Snapshots por escopo, APIs públicas específicas e respostas privadas no-store; testar também titulares com papéis de gestão |
| RNF-008 | Proteger recibos de visitantes | Segredo aleatório, apenas hash no banco, link com fragmento e consulta por cabeçalho; id do pedido não serve como credencial |
| RNF-009 | Validar identidade Google e evitar vínculo indevido | PKCE/state/nonce e validação do ID token; conexão a conta existente exige sessão local e identidade compatível |

O HTTPS protege o transporte quando corretamente configurado. O banco SQLite,
os materiais, os contatos comerciais e os backups não têm criptografia de conteúdo
aplicada pela própria aplicação. Criptografia de disco/backup, permissões do host
e gestão de chaves devem ser definidas na operação.

Não há MFA implementado, política completa de retenção/eliminação, trilha imutável
de auditoria, gestão formal de consentimentos de todos os tratamentos ou relatório
de conformidade. A presença de dados religiosos e pastorais exige decisões de
governança e acesso antes do uso real; os controles atuais não comprovam conformidade legal.

## Integridade e confiabilidade dos dados

| ID | Requisito | Situação e critério |
|---|---|---|
| RNF-010 | Operação composta gravar tudo ou nada | Transações com rollback; falha em estoque, matrícula ou validação não deixar pedido/vínculo parcial |
| RNF-011 | Preservar relações e unicidade | Chaves estrangeiras, índices e validações; e-mails, matrículas e reservas respeitam as restrições do domínio |
| RNF-012 | Não exceder capacidades em concorrência | Contagem transacional e testes de disputa; famílias também consomem vaga em célula |
| RNF-013 | Preservar histórico comercial aceito | Preço/termos da encomenda persistidos no item; valor recebido do cliente não determina total |
| RNF-014 | Evitar repetição com efeitos duplicados | Checkout por requestId retorna 409 na repetição; cancelamento não repõe estoque duas vezes; seed não duplica |
| RNF-015 | Atualizar esquema preservando registros | Migrações incrementais com user_version e testes de upgrade de esquemas anteriores |
| RNF-016 | Exibir datas de forma consistente | Atividades com instantes/fuso; exibição em America/Sao_Paulo; aniversário tem tratamento próprio sem divulgar idade |

Os serviços usam SQLite com WAL, foreign_keys habilitado e busy_timeout de 5s.
Isso protege consistência dentro da arquitetura escolhida; não cria alta disponibilidade.
O aplicativo deve permanecer em uma instância usando disco persistente local.

## Experiência móvel e acessibilidade

| ID | Requisito | Situação e critério |
|---|---|---|
| RNF-017 | Priorizar uso pelo celular | Navegação recolhida, home com atalhos em duas colunas, cartões para membros e conteúdo sem menu empilhado antes dele |
| RNF-018 | Evitar corte e rolagem horizontal da página | Grades adaptativas, min-width adequado, texto quebrável e diálogos com altura limitada/rolagem |
| RNF-019 | Facilitar toque e preenchimento | Botões compartilhados com alvo mínimo móvel de 44px e campos principais de 16px; verificar exceções em controles específicos |
| RNF-020 | Permitir operação por teclado e leitor de tela | Labels, foco visível, navegação atual, link de salto e primitivas de diálogo; menu fecha por Escape e retorna foco |
| RNF-021 | Não comunicar estado apenas por cor | Rótulos textuais de rede/status complementam as cores |
| RNF-022 | Homologar navegadores e aparelhos reais | Validação local em larguras emuladas registrada; Safari/Chrome móveis físicos e auditoria formal de acessibilidade ainda pendentes |

Não há alegação de certificação WCAG. Os ajustes compartilhados não dispensam
testar fluxos completos, zoom de texto, contraste, leitores de tela e teclado virtual.

## Limites atuais de entrada e processamento

| Entrada ou operação | Limite/regra implementada |
|---|---|
| Senha | 10–128 caracteres |
| JSON da comunidade e CSV | Corpo limitado a 1 MiB; importação de até 2.000 linhas |
| Material da EBD | Até 10 MiB; PDF, PNG, JPEG ou TXT UTF-8; validação de conteúdo/tipo |
| Período da agenda | Até 366 dias |
| Recorrência manual | Semanal ou mensal com término, limitada a um ano |
| Checkout | De 1 a 50 linhas; validação adicional de quantidade por produto/modalidade |
| Bilhete no checkout | Uma participação por pessoa/evento |
| Coordenação de rede | Até duas contas distintas |
| Liderança de célula | Primeiro líder e segundo opcional, com contas distintas |
| Check-in de aula | Quando aberto, de 15min antes do início até o fim |
| Check-in de evento | De 1h antes do início até o fim |

Estes são limites de negócio/proteção. Não são uma especificação de throughput,
número de usuários simultâneos nem tempo de resposta garantido.

## Desempenho e capacidade

**RNF-023 — Dimensionamento:** suportar o volume e a concorrência definidos pela
igreja com tempos de resposta acordados. **Ainda sem metas formalizadas.**
O seed de 400 pessoas exercita dados, buscas e telas; não é teste de carga.

Antes de homologar, definir hardware de referência, usuários simultâneos,
percentil de latência, taxa de erros, volume de arquivos e crescimento esperado.
Medir consulta de listas, relatórios/snapshots, login com scrypt, checkout e disputas
de vaga no mesmo cenário. O acesso síncrono ao banco e operações criptográficas
síncronas podem aumentar latência sob carga. Não há cache distribuído ou paginação
server-side generalizada; listas podem carregar snapshots inteiros.

**RNF-024 — Evolução de escala:** reavaliar banco e armazenamento antes de adotar
múltiplas instâncias. A configuração atual não deve ser escalada horizontalmente
compartilhando o arquivo SQLite.

## Disponibilidade, implantação e recuperação

| ID | Requisito | Situação e responsabilidade |
|---|---|---|
| RNF-025 | Executar em Linux local com disco persistente | Dockerfile/Compose e guia preparados; homologação no servidor de destino pendente |
| RNF-026 | Usar HTTPS em produção | Caddy com TLS interno no exemplo; TI deve configurar DNS, confiança do certificado e rede |
| RNF-027 | Reiniciar serviços após falha/reboot | Compose com restart unless-stopped; Docker precisa iniciar com o Linux |
| RNF-028 | Verificar saúde operacional | Healthcheck HTTP de login; banco, e-mail e módulos precisam de verificações adicionais |
| RNF-029 | Fazer backup consistente de banco e materiais | Script com bloqueio de gravação e manifesto; agendamento e cópia externa não são automáticos |
| RNF-030 | Restaurar e comprovar integridade | Procedimento documentado; TI deve testar recuperação em volume separado e registrar duração/resultado |
| RNF-031 | Definir disponibilidade e recuperação | SLO, RPO, RTO e retenção ainda não acordados; não há failover automático |

RPO é a perda máxima de dados aceitável; RTO é o tempo máximo para retomar a operação.
O guia sugere backup diário, mas a aplicação não garante essa periodicidade.
Uma falha do único servidor interrompe o serviço até a recuperação.

Atualizações devem ocorrer após backup. Migrações são automáticas; rollback de
uma mudança de esquema requer estratégia de restauração compatível, não apenas
trocar a imagem. O backup local isolado não protege contra perda do servidor inteiro.

## Manutenibilidade e observabilidade

| ID | Requisito | Situação e critério |
|---|---|---|
| RNF-032 | Separar contratos, serviços e interface | Domínios organizados em diretórios TypeScript e validação no servidor |
| RNF-033 | Verificar regressões antes de liberar | Testes, typecheck, lint, build e smoke HTTP com bancos temporários |
| RNF-034 | Tornar operação reproduzível | npm ci, scripts explícitos, exemplos de env, Dockerfile e guias |
| RNF-035 | Preservar rastreabilidade de gestão | Tabela audit e registros de erro; não registra toda leitura, não é log inviolável |
| RNF-036 | Detectar falhas e acionar operação | Logs do processo/Compose disponíveis; métricas, tracing, alertas e centralização ainda não implementados |
| RNF-037 | Manter documentação coerente com código | Atualizar requisitos, papéis, variáveis, contratos e guias ao alterar o comportamento |

Comandos de validação:

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm run test:smoke
```

O smoke depende do build e inicia servidor de produção em porta livre com banco
temporário. Testes não devem usar ou limpar o banco real. Há testes de persistência,
migração, revogação, isolamento, concorrência e fluxos HTTP; isso não substitui
pentest, teste de carga ou homologação dos responsáveis pelos módulos.

## Dependências externas e pendências

- OAuth Google: credenciais, domínio e conectividade de saída.
- E-mail de produção: webhook HTTPS e adaptador confiável; fila/retry de entrega
  garantida não estão implementados. Desenvolvimento usa caixa local privada.
- Rede: acesso público sem conta continua limitado à alcançabilidade do servidor local.
- Pagamentos: não há provedor, webhook financeiro ou confirmação automática.
- Decisões antes do uso real: retenção, perfis pastorais, acesso de líderes a
  cadastros comuns, responsáveis por operação, backup externo e recuperação.

Fontes: arquivos de autenticação, autorização, validação e banco em `src/lib/`,
limites das APIs em `src/app/api/`, componentes compartilhados, `scripts/`,
testes automatizados e configuração em `deploy/`, Dockerfile e Compose.
