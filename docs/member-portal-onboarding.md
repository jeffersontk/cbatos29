# Portal e primeiro acesso

Após entrar com e-mail ou Google, a pessoa acessa o portal pessoal. Na primeira
visita, pode selecionar vários ministérios e uma célula, informar que ainda não
participa ou adiar. Ao salvar, a conclusão fica registrada e o formulário deixa
de aparecer. Ao adiar, ele poderá aparecer na próxima visita.

O formulário apresenta três etapas: Ministérios, Célula e Conferência. As listas
têm busca sem distinção de acentos; células podem ser encontradas pelo nome,
bairro ou liderança. As seleções permanecem ao buscar e voltar. A conferência
permite revisar e alterar as escolhas antes da gravação final. Listas com rolagem
e botões separados do conteúdo mantêm o fluxo utilizável no celular.

As escolhas são autodeclarações: ministérios recebem um registro de interesse e
a célula recebe uma solicitação pelo fluxo existente. A liderança confirma os
vínculos. Isso não concede cargos, acesso administrativo ou membresia verificada.
Vínculos e solicitações existentes são preservados. Transferências continuam na
página Células.

O membro encontra Células, Eventos/calendário e EBD no portal. Em Células, vê os
dados da própria célula e nomes dos integrantes, com indicação da liderança.
Contatos e informações pastorais de outras pessoas não são expostos.

Líderes de célula recebem acesso à gestão somente das células sob sua
responsabilidade. Esse papel isolado não permite gestão geral de membros,
eventos, calendário ou visão geral administrativa. Outros papéis acumulados
mantêm suas permissões específicas. A visão geral é exclusiva do administrador.
Pedidos e reservas pessoais continuam disponíveis em Minha conta → Meus pedidos.

## Persistência e validação

A migração 14 cria `member_onboarding`, mantendo o banco existente. O endpoint
`/api/onboarding` exige sessão; a gravação valida origem, opções ativas e a conta
atual. A transação é atômica e idempotente. As permissões e o escopo da célula são
recalculados no servidor.

Verificação: 184 testes automatizados, 36 cenários HTTP em banco temporário,
lint e build. O primeiro acesso com múltiplos ministérios e a lista da célula
também foram verificados na interface com contas fictícias locais.
