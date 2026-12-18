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
