# Visão geral da plataforma CB Atos 29

**Data de referência: 28/11/2026.** A plataforma reúne o site da igreja, o portal
pessoal e a gestão da comunidade. O destino de hospedagem definido é um servidor
Linux na rede local, acessado pelo navegador em computadores e celulares.

O núcleo implementado inclui autenticação, cadastros e famílias, hierarquia das
células, EBD, ministérios, escalas, eventos, agenda, loja e vitrine de empreendedores.
Pagamento online, financeiro e comunicação segmentada ainda não estão implementados.

## Documentação consolidada

| Documento | Conteúdo |
|---|---|
| [Arquitetura](arquitetura.md) | Componentes, implantação, fluxos, dados, APIs e decisões técnicas |
| [Requisitos funcionais](requisitos-funcionais.md) | Funcionalidades, regras de negócio, papéis e critérios de aceite |
| [Requisitos não funcionais](requisitos-nao-funcionais.md) | Segurança, integridade, UX, operação, testes e lacunas |
| [Hierarquia de células](hierarquia-celulas.md) | Configuração de redes, duplas de liderança e limites de acesso |
| [Loja e empreendedores](loja-eventos-empreendedores.md) | Pedidos, retirada, encomendas, ingressos e publicação de negócios |
| [Servidor Linux](servidor-linux.md) | Instalação, HTTPS interno, persistência, atualização e restauração |
| [Login Google](google-login.md) | Configuração do cliente OAuth e vínculo de contas |
| [Seed local](seed-local.md) | Dados fictícios, execução e preservação dos registros |
| [Ensino e atividades](fases-5-8.md) | Detalhes de EBD, ministérios, eventos e calendário |

## Situação dos módulos

| Área | Situação atual |
|---|---|
| Site público | Disponível; parte do conteúdo institucional é definida em código |
| Login e cadastro | Disponíveis; cadastro comum imediato |
| Google | Código implementado; depende das credenciais e domínio configurados |
| Recuperação de senha | Implementada; entrega real depende do adaptador de e-mail |
| Membros e famílias | Persistência, importação, edição, arquivo e portal pessoal |
| Células e redes | Geral, coordenadores de rede e uma ou duas lideranças por célula |
| EBD | Turmas, professores, matrículas, aulas, presença e materiais privados |
| Ministérios | Liderança, interesses, participantes, escalas e substituições |
| Eventos | Gratuitos, pagos públicos e pagos exclusivos; reservas e check-in |
| Calendário | Agenda derivada e compromissos manuais com recorrência e visibilidade |
| Loja | Estoque, encomendas, pedidos e retirada; sem cobrança online |
| Empreendedores | Publicação imediata para verificados e vitrine restrita |
| Financeiro | Tela de prévia; sem operação financeira real |
| Comunicação | Tela de prévia; sem campanhas, WhatsApp ou notificações de atividades |
| Linux de destino | Arquivos e guia preparados; implantação/homologação não comprovadas |

## Pessoas, vínculo e responsabilidades

São conceitos independentes:

1. **Conta:** permite autenticação e acesso ao portal pessoal.
2. **Vínculo com a igreja:** confirmação administrativa de que a pessoa integra a igreja.
3. **Responsabilidades:** papéis e atribuições que liberam gestão de áreas específicas.

Cadastro não comprova vínculo religioso. Casamento não concede permissões. Cada
pessoa usa a própria conta e pode acumular responsabilidades; as permissões são
a união dos seus papéis, respeitando os grupos sob sua gestão. O portal pessoal
continua mostrando dados próprios mesmo quando o titular é administrador.

Na hierarquia de células, a liderança geral acompanha todas as redes; cada casal
de coordenadores usa duas contas atribuídas à mesma rede; uma célula pode ter
uma ou duas contas líderes, independentemente do estado civil.

## Resumo da arquitetura

```mermaid
flowchart LR
    U["Navegadores de membros e liderança"] --> P["Caddy HTTPS no Linux"]
    P --> A["Next.js e React<br/>Páginas, APIs e serviços"]
    A --> D["SQLite em disco persistente"]
    A --> F["Materiais privados da EBD"]
    A -. "Opcional" .-> G["Google OAuth"]
    A -. "Configuração necessária" .-> M["Adaptador de e-mail"]
```

É um monólito modular: os módulos compartilham aplicação e banco, com regras
separadas por domínio. A arquitetura atual exige uma instância Node e disco local
persistente. Não está preparada para múltiplas réplicas compartilhando o SQLite.

## Dados fictícios e validação

O seed gera 400 pessoas fictícias, 30 células, 8 ministérios e 5 turmas de EBD.
São 400 vínculos de participantes nos ministérios e 395 matrículas na EBD; cinco
pessoas são professores. As três redes têm dez células e duas contas coordenadoras
cada, além de uma liderança geral. Há 24 células com dois líderes e seis individuais.
Contas e registros anteriores são preservados; o total do banco pode ser maior.
Esses volumes servem para testar telas, não comprovam capacidade de usuários simultâneos.

Em 28/11/2026, `npm test` aprovou **98 testes**, além de tipos, lint, build e
**26 grupos de testes HTTP**, após a inclusão da paginação e revisão da autenticação.
Esta consolidação de documentação não equivale a uma homologação em produção.

As listas extensas agora usam paginação de interface com 10, 25 ou 50 registros,
preservando busca, filtros e contagens globais. Paginação no banco/API é uma
evolução distinta; a aplicação ainda carrega os snapshots completos autorizados.

## Próximas decisões

- Configurar domínio, certificados e transporte de e-mail no Linux de destino.
- Configurar OAuth Google quando as credenciais estiverem disponíveis.
- Homologar fluxos e acessibilidade em aparelhos físicos.
- Definir desempenho esperado, disponibilidade, retenção e objetivos de recuperação.
- Automatizar e testar backup externo e restauração.
- Planejar pagamentos, financeiro e comunicação como entregas separadas.

As especificações em `superpowers/` preservam decisões e etapas históricas. Para
o estado atual, comece pelos quatro documentos consolidados listados acima.
