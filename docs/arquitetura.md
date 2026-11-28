# Arquitetura da plataforma CB Atos 29

Referência: 28/11/2026. Descreve a implementação do repositório e o desenho de
implantação preparado para Linux local; não afirma que o servidor já foi implantado.

## Estilo e tecnologias

A aplicação é um **monólito modular** em Next.js 16, React 19 e TypeScript. O
App Router organiza páginas e Route Handlers. Componentes de servidor consultam
serviços diretamente; componentes interativos usam hooks e chamadas HTTP `fetch`.
Tailwind CSS, componentes locais e primitivas Radix compõem a interface.

O runtime é Node.js 24, com requisito declarado `>=24.12.0 <25`. O banco é SQLite,
acessado diretamente por `node:sqlite`, sem ORM. O acesso síncrono e as gravações
serializadas precisam ser considerados ao dimensionar a carga.

Não há microsserviços, broker de mensagens, fila de processamento, WebSocket nem
gateway de pagamento. Dependências instaladas não significam integrações operacionais.

## Organização do código

| Caminho | Responsabilidade |
|---|---|
| `src/app/` | Páginas públicas, autenticação, portal, dashboard e APIs |
| `src/components/` | Navegação, componentes visuais e clientes de gestão |
| `src/lib/auth/` | Papéis, rotas permitidas, cookies e sessão para páginas |
| `src/lib/server/auth.ts` | Senhas, sessões, recuperação e bootstrap |
| `src/lib/server/community.ts` | Operações e snapshots de membros, famílias e células |
| `src/lib/server/records.ts` | Leitura dos registros e escopos de gestão |
| `src/lib/server/cells.ts` e `cell-networks.ts` | Liderança, redes, lotação e transferências |
| `src/lib/server/activities/` | EBD, materiais, ministérios, eventos e calendário |
| `src/lib/server/commerce/` | Catálogo, checkout, pedidos, bilhetes e empreendimentos |
| `src/lib/server/db.ts` | Conexão, migrações, SQL e transações |
| `src/lib/community/`, `activities/`, `commerce/` | Contratos de dados dos domínios |
| `src/lib/platform/` | Conteúdo institucional, tipos e dados de apresentação legados |
| `scripts/` | Bootstrap, seed, backup, caixa local de e-mail e smoke HTTP |
| `tests/` | Testes de serviços, permissões, migrações, concorrência e UI |
| `deploy/`, `Dockerfile`, `compose.yaml` | Implantação e variáveis do servidor |

## Camadas e execução

```mermaid
flowchart TB
    UI["Interface React<br/>Site, portal e dashboard"]
    SSR["Páginas e ações de servidor"]
    HTTP["Route Handlers<br/>APIs por domínio"]
    AUTH["Identidade e autorização<br/>Papel atual e atribuição ao grupo"]
    SVC["Serviços de domínio<br/>Validação, regras e transações"]
    DB["SQLite<br/>Tabelas, índices, views e triggers"]
    FILES["Armazenamento privado de materiais"]
    UI --> SSR
    UI --> HTTP
    SSR --> AUTH
    HTTP --> AUTH
    AUTH --> SVC
    SVC --> DB
    SVC --> FILES
```

A proteção de navegação usa `src/proxy.ts` para `/dashboard` e `/member`. Cada
página e serviço também aplica suas verificações. Ocultar um botão não substitui
a autorização do servidor. Mutações HTTP privadas recebem o token da sessão e
reavaliam a pessoa e os papéis antes de gravar.

Os snapshots são visões de dados por usuário, não cópias independentes do banco.
As listas extensas possuem paginação de apresentação (10, 25 ou 50 itens), após
busca e filtros. O tráfego e a consulta ainda usam snapshots completos; não há
paginação SQL/HTTP generalizada nesta entrega.
`view=member` mantém o escopo pessoal. Listas públicas excluem dados de gestão.
Os seletores de liderança podem usar um diretório mínimo de id/nome sem expor
o perfil completo ou a família de candidatos fora do escopo.

## Identidade e autorização

- Senhas: `scrypt` com salt individual e comparação apropriada de hashes.
- Sessão: token aleatório opaco; o cookie não contém um JWT com permissões.
- Persistência da sessão: hash do token no SQLite, associado à pessoa e expiração.
- Cookie: `HttpOnly`, `SameSite=Lax` e `Secure` em produção; duração de oito horas.
- Papéis atuais são consultados no banco; atribuições a redes/células também
  participam da decisão, inclusive em contas com várias responsabilidades.
- Redefinir senha, sair e arquivar conta revogam credenciais conforme o fluxo.
- Google usa OAuth/OIDC com PKCE, state, nonce e validação do ID token.
  O JWT do Google valida a identidade externa; não substitui a sessão local.

O vínculo com a igreja (`churchMember`) e a verificação de empreendedor
(`entrepreneurVerified`) são separados dos papéis. `approved` é uma condição
técnica do acesso, não comprovação de vínculo religioso. Cadastro comum é imediato.

## Persistência e modelo de dados

| Domínio | Tabelas principais |
|---|---|
| Pessoas | `members`, `family`, `profile_changes`, `audit` |
| Acesso | `sessions`, `password_resets`, `rate_limits`, `oauth_accounts`, `google_attempts` |
| Células | `cells`, `cell_networks`, `cell_network_coordinators`, `cell_requests`, `expansion` |
| EBD | `ebd_classes`, `ebd_enrollments`, `ebd_lessons`, `ebd_attendance`, `ebd_materials` |
| Ministérios | `act_ministries`, `ministry_interests`, `ministry_volunteers`, `ministry_assignments` |
| Eventos | `act_events`, `event_registrations`, `commerce_tickets` |
| Agenda | `calendar_entries`, `birthday_preferences` |
| Loja | `store_products`, `store_orders`, `store_items` |
| Empreendedores | `enterprises` |

```mermaid
erDiagram
    MEMBERS ||--o{ FAMILY : possui
    CELL_NETWORKS ||--o{ CELL_NETWORK_COORDINATORS : possui
    MEMBERS ||--o{ CELL_NETWORK_COORDINATORS : coordena
    CELL_NETWORKS o|--o{ CELLS : organiza
    CELLS o|--o{ MEMBERS : recebe
    MEMBERS o|--o{ CELLS : lidera
    MEMBERS ||--o{ EBD_CLASSES : ensina
    EBD_CLASSES ||--o{ EBD_ENROLLMENTS : possui
    MEMBERS ||--o{ EBD_ENROLLMENTS : frequenta
    MEMBERS ||--o{ ACT_MINISTRIES : lidera
    ACT_MINISTRIES ||--o{ MINISTRY_VOLUNTEERS : integra
    MEMBERS ||--o{ MINISTRY_VOLUNTEERS : participa
    MEMBERS o|--o{ STORE_ORDERS : solicita
    STORE_ORDERS ||--o{ STORE_ITEMS : contem
    STORE_ORDERS ||--o{ COMMERCE_TICKETS : gera
    ACT_EVENTS ||--o{ COMMERCE_TICKETS : disponibiliza
    MEMBERS ||--o{ ENTERPRISES : publica
```

O diagrama mostra as relações centrais, não todas as tabelas. `cells.leaderId`
e `cells.coLeaderId` são duas referências opcionais e distintas para contas líderes.
`members.cellId` é a participação da pessoa, separada de sua responsabilidade.
Redes admitem até duas contas coordenadoras pela regra do serviço.

As migrações são incrementais, controladas por `PRAGMA user_version` e aplicadas
ao abrir o banco. O conjunto atual tem sete migrações. O bootstrap administrativo
é explícito; o seed usa marcadores próprios de versão e nunca roda na inicialização.

SQLite usa WAL, chaves estrangeiras e espera de bloqueio de cinco segundos.
Gravações passam por `BEGIN IMMEDIATE`/commit/rollback; leituras compostas podem
usar transação de leitura. Índices, unicidade e validações protegem vínculos,
duplicações e capacidades. A view `event_occupancy` soma inscrições confirmadas
e bilhetes não cancelados para compartilhar a lotação entre os dois fluxos.

## Superfície HTTP

| Endpoint | Uso |
|---|---|
| `GET/POST /api/community` | Snapshot e ações de comunidade; aceita escopo pessoal |
| `GET /api/platform` | Leitura autenticada de comunidade, mantida por compatibilidade |
| `GET/POST /api/activities` | Ensino, ministérios, eventos e agenda |
| `GET /api/activities/public` | Atividades públicas sem dados privados |
| `POST /api/activities/materials` | Upload privado e autorizado |
| `GET /api/activities/materials/[id]` | Download autorizado |
| `GET/POST /api/commerce` | Visão privada e ações de comércio/empreendedores |
| `GET /api/commerce/public` | Catálogo público |
| `POST /api/commerce/checkout` | Pedido autenticado ou de visitante |
| `GET /api/commerce/receipt` | Consulta por segredo no cabeçalho `X-Order-Token` |
| `/auth/google` e `/auth/google/callback` | Início e retorno de OAuth Google |
| `/auth/forgot-password`, `/auth/reset-password` | Ativação e recuperação |
| `POST /logout` | Revogação de sessão |

As APIs de domínio usam ações como `{action,payload}`; não são uma API REST
por entidade nem um contrato OpenAPI versionado. Respostas privadas usam no-store.
Mutações validam origem, conteúdo, tamanho, identidade e regras de negócio.

## Fluxos com consistência especial

**Células:** vínculo real só muda por operação autorizada ou aprovação. A lotação
considera a pessoa e familiares vinculados. Transferir exige acesso à origem e
destino, salvo a abrangência administrativa/geral; entrada sem célula pode ser
aprovada pela liderança do destino.

**Checkout:** uma transação valida catálogo, calcula preços em centavos no servidor,
reserva estoque/capacidade e cria pedido e bilhetes. `requestId` repetido resulta
em 409, sem reproduzir o recibo anterior. O segredo do recibo é entregue ao cliente;
somente seu hash fica no banco. O link privado usa fragmento, não query string.

**Encomendas:** aceite exige a versão vigente das regras. O item guarda preço,
termos e previsão aceitos para preservar o histórico após mudanças no produto.

**Materiais:** o banco armazena metadados; o conteúdo fica fora de `public` em
diretório privado. O download revalida o acesso. Backup precisa incluir ambos.

## Implantação no Linux local

```mermaid
flowchart LR
    N["Celulares e computadores<br/>Rede local"] -->|"HTTPS 443"| C["Container Caddy<br/>TLS interno"]
    C -->|"HTTP na rede Docker"| A["Uma instância app:3000<br/>Next.js / Node.js"]
    A --> V["Volume community-data<br/>SQLite e materiais"]
    C --> CERT["Volumes de certificados"]
    V -. "Backup + cópia externa" .-> B["Outro disco ou máquina"]
```

Compose inclui reinício automático e healthcheck HTTP de `/login`. Esse teste
não comprova todos os módulos, banco, envio de e-mail nem a qualidade dos backups.
O container da aplicação roda como usuário `node`; a porta 3000 não é publicada
no host pelo Compose. O Caddy publica 80/443 e usa autoridade interna no exemplo.

O acesso é limitado à rede que consegue alcançar esse servidor. Evento ou loja
"públicos" significam sem exigir conta; não significam publicação na internet.
Google e envio de e-mail exigem conectividade de saída e configuração própria.
Um domínio válido compatível com Google exige o arranjo descrito no guia de OAuth.

## Configuração e operação

| Variável | Finalidade |
|---|---|
| `COMMUNITY_DB_PATH` | Arquivo SQLite |
| `ACTIVITY_MATERIALS_DIR` | Conteúdo privado da EBD |
| `APP_BASE_URL` | Origem canônica, redirects e validação de origem |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` | Bootstrap explícito; não redefinem senha existente |
| `MAIL_OUTBOX_DIR` | Caixa privada de desenvolvimento |
| `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_TOKEN` | Adaptador externo de entrega de e-mail |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | OAuth Google opcional |
| `STORE_PICKUP_LOCATION` | Local de retirada; usa endereço da igreja como fallback |
| `APP_HOST` | Nome atendido pelo Caddy no Compose |

Os exemplos de ambiente não contêm credenciais reais. Banco, materiais, senhas,
caixa de e-mail e backups locais não devem ir ao Git.

`npm run db:backup` produz banco, materiais e manifesto de completude sob bloqueio
de gravação. Agendamento, retenção e cópia externa são operações do servidor;
o aplicativo não as automatiza. Consulte o guia Linux antes de restaurar.

## Restrições e evolução

Uma única instância de aplicação deve usar o SQLite em disco local persistente.
Não usar réplicas compartilhando arquivo, NFS/SMB ou filesystem efêmero. Evoluir
para PostgreSQL e revisar transações, migrações e arquivos se houver necessidade
de múltiplas instâncias, alta disponibilidade ou maior concorrência.

Financeiro e comunicação são prévias. Pagamentos, estornos, conciliação e avisos
de pedidos não têm processamento real. Conteúdo institucional ainda não possui
um CMS completo. Observabilidade centralizada e objetivos de capacidade precisam
ser definidos antes de assumir compromissos de operação.

Fontes locais: `package.json`, `src/app/`, `src/proxy.ts`, `src/lib/server/`,
`src/lib/auth/`, `scripts/`, `Dockerfile`, `compose.yaml` e `deploy/`.
