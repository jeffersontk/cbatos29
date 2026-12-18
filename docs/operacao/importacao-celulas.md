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
