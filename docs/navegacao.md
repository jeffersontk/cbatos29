# Navegação do sistema

O catálogo compartilhado fica em `src/lib/navigation.ts`. Landing, páginas públicas, portal e gestão usam o mesmo cabeçalho e a mesma ordem de opções para a mesma sessão. O desktop usa menus; o celular apresenta os mesmos destinos em grupos. A autorização continua validada no servidor.

## Igreja — links principais

| Opção | Destino |
|---|---|
| Home | `/#home` |
| Eventos | `/#eventos` |
| Assistir online | `/assistir` |
| Sobre | `/sobre` |
| Doação | `/#doacao` — respeita a configuração da landing |

## Explorar — disponível no cabeçalho

| Opção | Destino | Acesso |
|---|---|---|
| Agenda da igreja | `/calendar` | Público |
| Loja e eventos | `/loja` | Público, preservando a sessão existente |
| Vitrine de negócios | `/empreendedores` | Conta autenticada; conteúdo reservado a membros reconhecidos da igreja |

## Minha conta — pessoa autenticada

| Opção | Destino |
|---|---|
| Meu portal | `/member` |
| Meu perfil e família | `/member/perfil` |
| Meus pedidos e ingressos | `/member#member-orders` |
| Meus negócios | `/empreendedores/meus-negocios` — publicar exige verificação de empreendedor |
| Sair | POST `/logout` |

## Gestão — somente destinos autorizados para cada conta

| Opção | Destino |
|---|---|
| Visão geral | `/dashboard` |
| Membros | `/dashboard/members` |
| Células | `/dashboard/cells` |
| Ministérios | `/dashboard/ministries` |
| EBD | `/dashboard/ebd` |
| Eventos | `/dashboard/events` |
| Calendário | `/dashboard/calendar` |
| Loja | `/dashboard/store` |
| Empreendedores | `/dashboard/entrepreneurs` |
| Transmissão | `/dashboard/transmission` |
| Personalizar site | `/dashboard/landing` |
| Financeiro (em breve) | `/dashboard/finance` |

Os destinos de gestão são filtrados por `canAccessDashboardPath`. A vinculação real continua necessária para transmissão e para lideranças com escopo limitado.

## Navegações contextuais

| Fluxo | Destino ou interação |
|---|---|
| Detalhar turma da EBD | `/member/ebd/[id]` |
| Detalhar ministério na gestão | `/dashboard/ministries/[id]` |
| Acompanhar pedido | `/loja/pedido` — acompanhamento pelo acesso específico do pedido |
| Transferir célula | Modal no perfil; mantém vínculo atual até aprovação |
| Participar de ministério | “Quero servir” no portal |
| Comentar evento encerrado | Modal “Como foi o evento?” no portal |
| Comentar negócio | Modal na vitrine |
| Contatar empreendedor | WhatsApp informado no negócio |
| Login / cadastro | `/login`, `/signup` |
| Recuperar / redefinir acesso | `/auth/forgot-password`, `/auth/reset-password` |
| Conectar Google | `/auth/google` a partir do perfil |

As rotas institucionais auxiliares `/celulas` e `/ebd` e a prévia `/dashboard/communication` também existem. Não foram promovidas ao menu principal: o fluxo funcional de células e EBD está no perfil/portal e na gestão; comunicação permanece uma prévia.

## Nomes consistentes

- **Home** sempre abre o site institucional.
- **Meu portal** sempre abre a home pessoal, sem alternar com “Início do portal”.
- **Agenda da igreja** é o calendário consultivo; **Gestão → Calendário** é a operação administrativa.
- **Vitrine de negócios** é consulta; **Meus negócios** é edição das próprias publicações; **Gestão → Empreendedores** é administração.
- **Sair** aparece em qualquer cabeçalho autenticado; **Entrar** aparece somente sem sessão.
