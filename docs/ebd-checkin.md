# Presença da EBD por código

- Cada aula recebe automaticamente um código numérico de quatro dígitos, incluindo zeros à esquerda. Editar título ou horário não troca o código.
- O código é associado à aula. Pode ser reutilizado em aulas diferentes; não há limite de 10 mil aulas no histórico. O identificador técnico anterior permanece no banco, sem exposição ao aluno.
- Somente administrador e professor responsável recebem o código no snapshot de gestão. A visualização pessoal do professor também não expõe códigos.
- O aluno informa o código com teclado numérico. O servidor exige conta ativa, matrícula ativa, aula não cancelada, turma não arquivada e check-in habilitado.
- Janela: de 15 minutos antes do início até o término da aula, conforme horário de Brasília. A presença é registrada uma única vez; correção de ausência continua com o responsável autorizado.
- Novas aulas vêm com presença por código habilitada. O professor pode fechar e reabrir o check-in da própria aula, sem ampliar a janela de horário.
- São permitidas seis tentativas por conta em um minuto. Tentativas inválidas consomem o limite mesmo quando a operação é rejeitada; a mensagem orienta aguardar.

## Destaque no portal

O topo do portal mostra “É hora da EBD” aos domingos de Brasília, apenas enquanto existir uma aula própria na janela de check-in. Isso inclui o início do portal, a EBD e os demais módulos, sem exigir troca de ambiente.

Para aluno matriculado, o formulário fica acessível diretamente. Depois da confirmação, aparece o estado de presença. Se a equipe já registrou ausência, o aluno é orientado a falar com o professor.

Para professor responsável, o destaque apresenta código grande, estado do check-in e atalho direto para a chamada da aula. Administrador recebe as aulas no seu escopo global. Cargos acumulados não ampliam o escopo do professor.

O componente revalida dados enquanto o portal está visível aos domingos; ações locais de check-in notificam as outras seções de EBD abertas para atualizar os registros.

O horário institucional informa domingo às 9h, sem término. Por isso, início e fim das aulas cadastradas controlam o destaque. Sem aula agendada ou sem matrícula/responsabilidade, não há um formulário de presença genérico.

## Banco e verificação

Migração 19 adiciona `ebd_lessons.attendanceCode` e gera códigos para aulas existentes. Matrículas, presença e códigos técnicos antigos são preservados. A conversão muda o código anunciado para aulas antigas; o professor deve consultar o novo código na plataforma.

Validação: 279 testes passaram, incluindo migração de banco, quatro dígitos, zeros à esquerda, estabilidade em edições, janela de horário, duplicidade, limitação de tentativas e isolamento de códigos por responsabilidade. Lint e TypeScript passaram. Uma prévia local estática de domingo foi conferida em 320 e 393 px; essa prévia valida distribuição visual, enquanto os testes automatizados validam o comportamento do servidor.

O cálculo histórico do percentual de frequência continua como antes. A definição de períodos individuais de matrícula permanece um tópico separado da revisão da EBD.
