# Importação de células e pré-cadastro de líderes

- A operação `/api/admin/cell-import` exige administrador autenticado e origem válida.
- Primeiro enviar `{rows, dryRun:true}` para validar; `dryRun:false` aplica o lote inteiro em uma transação.
- Cada linha contém somente `name`, `email`, `phone`, `day`, `time`, `neighborhood`.
- Contas são reutilizadas por e-mail. Senhas, nomes, contatos e papéis existentes são preservados; acrescenta-se apenas o papel de líder de célula.
- Novas contas ficam sem senha padrão. O primeiro acesso Google pode associar o e-mail verificado somente a um pré-cadastro ainda não reivindicado. Contas comuns continuam exigindo associação explícita.
- Horário e bairro ausentes ficam sinalizados para conferência. Rede pendente; capacidade inicial 20. Repetir o mesmo lote não duplica células.
- No primeiro acesso, o líder confirma nome, telefone opcional e bairro, além dos passos de ministérios e célula. A conclusão é registrada sem alterar seus papéis.
- Para entrar com senha, usar “Esqueci a senha / ativar acesso”. O envio do link depende do transporte de e-mail configurado no servidor.
- A importação não dispara mensagens nem distribui senhas. Fazer backup antes de aplicar em produção.
- CSVs e relatórios com dados pessoais devem ficar fora do controle de versão.

## Execução de 18/12/2026

- Versão publicada: `797f15e`; migração 17.
- Lote aplicado: 69 células, 64 novos líderes, 7 registros com horário/bairro pendentes.
- Os 5 cadastros e a célula que já existiam foram preservados. Total após a operação: 69 contas e 70 células.
- Backup imediatamente anterior ao lote: `/srv/apps/site-atos29/backups/data-2026-12-18_091502.tgz`.
- Conferência por e-mail e liderança: todos os 64 líderes associados às 69 células; simulação repetida ignorou as 69 linhas sem duplicar registros.
- Google configurado; envio de links por e-mail ainda não configurado no momento da importação.
- CSV original, payload e relatório de pendências permanecem fora do Git.
