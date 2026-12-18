# Consolidação do diretório oficial

A operação administrativa `/api/admin/directory-import` exige sessão de administrador e origem válida. O CSV nunca deve ser versionado.

1. Associar cada linha à impressão digital da importação original (e-mail, dia, hora e bairro).
2. Simular com `dryRun:true`. Linhas desconhecidas, nomes ambíguos, horários incompatíveis ou redes conflitantes impedem o lote.
3. Fazer backup e aplicar com `dryRun:false`. A operação inteira é transacional.
4. Conferir células ativas, líderes, redes, ministérios e pendências; repetir a simulação para confirmar idempotência.

- Agrupar somente registros cujo nome oficial começa por “Célula”. Redes, coordenação e pastor presidente são funções, não células.
- Duplicatas são arquivadas, conservando a referência à célula oficial. Participantes, familiares e solicitações são preservados. Registros consolidados não podem ser restaurados como células independentes.
- Células e ministérios aceitam lideranças compartilhadas. Cada conta mantém os papéis cumulativos e gerencia apenas os recursos explicitamente vinculados.
- As redes recebem os coordenadores informados; a rede de cada célula permanece pendente quando não consta do arquivo.
- Ministério sem nenhuma liderança identificada fica registrado no diretório pendente, visível à administração. Não se cria conta com e-mail inventado nem se concede o vínculo antes da identificação.
- Títulos pastorais não concedem administração da plataforma.
- CEP com formato inválido é sinalizado, sem correção por suposição. CEP não é acrescentado à listagem pública de células.

## Execução de 18/12/2026

- Versão publicada: `056d46b`, migração 18.
- Backup imediatamente anterior à consolidação: `/srv/apps/site-atos29/backups/data-2026-12-18_095422.tgz`.
- 30 células oficiais e 62 associações de liderança. Arquivados 32 duplicados e 7 registros de funções; mantida a célula anterior ao CSV. Resultado: 31 células ativas, 39 arquivadas e 69 contas preservadas.
- Redes: Amarela com 2 coordenadores, Vermelha com 2 e Azul com 1 informado. A liderança geral das células foi atribuída conforme confirmação do responsável; nenhum acesso de administrador foi concedido pelo título pastoral.
- 23 ministérios registrados: 18 ativos e 5 pendentes de identificar a liderança por e-mail. 20 vínculos de liderança aplicados e 8 vínculos pendentes.
- Dois registros do CSV trazem o mesmo CEP com 9 dígitos, correspondente a uma célula. CEP não foi corrigido por suposição.
- Conferência de todos os vínculos em produção e simulação repetida sem novos arquivamentos. Header do desktop conferido ausente; mobile validado em 320 e 393 px sem overflow.
