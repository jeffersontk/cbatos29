# Portal único — desenho aprovado

Aprovado pelo usuário em 11/12/2026, com prioridade explícita para mobile first.

Uma entrada `/portal` após login, menu persistente e módulos únicos. Celular: Início, Células, Agenda e Mais em barra inferior com safe area. Desktop: menu lateral, sem trocar de área. Mais abre navegação completa em painel acessível. Cabeçalho compacto mostra igreja, página e conta.

Células, EBD, Eventos e Ministérios têm participação e aba Gerenciar somente quando autorizada. Loja, membros e configurações administrativas respeitam as capacidades atuais. Papéis cumulativos não aumentam acesso a recursos alheios. Administração não vira atalho para permissões globais. A página inicial reúne próximos compromissos, participação e atalhos para responsabilidades reais; não repete o menu inteiro.

Rotas antigas member/dashboard redirecionam para equivalentes portal, preservando query. Rotas canônicas despacham páginas existentes com dados e autorização originais, dentro de um shell comum. IDs de turmas/ministérios e origens da agenda preservados. APIs permanecem iguais. Nenhuma migração ou dado fictício necessário.

Alternativas: apenas compartilhar cabeçalho manteria a troca conceitual; reescrever todos os módulos aumentaria o risco sem benefício imediato. A opção aprovada unifica navegação, URLs e contexto e reaproveita operações já verificadas.

Visual: manter azul da igreja e tipografia Roboto; superfícies sólidas, menos gradientes e contornos repetidos; conteúdo alinhado à esquerda, controles de pelo menos 44px, uma área principal e sem rolagem horizontal a 320px. Back e links profundos funcionam. Conta e site público não ocupam o menu principal repetidamente.

Não inclui pagamentos, mudança de política de cargos ou cadastro. A entrega é verificada por testes de rotas/permissões, HTTP, build/lint e inspeção mobile/desktop quando disponível.
