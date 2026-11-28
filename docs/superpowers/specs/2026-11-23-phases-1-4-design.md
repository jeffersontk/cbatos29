# Fases 1 a 4 — desenho aprovado para execução

O usuário autorizou executar as quatro primeiras fases e delegou a escolha da arquitetura.
Preservar Next.js e as telas existentes. Proposta técnica do implementador: SQLite via
node:sqlite, Node 24, armazenamento em data/community.sqlite, migrações versionadas,
transações, chaves estrangeiras e WAL. Sem serviços externos obrigatórios para teste local.
Produção exige uma instância Node com disco persistente; não usar filesystem efêmero.
Destino confirmado pelo usuário: servidor Linux local. Incluir Docker Compose,
volumes persistentes, proxy HTTPS interno, reinício automático e instruções de backup.

Autenticação: scrypt com salt, tokens opacos aleatórios com hash no banco, expiração de
8h, logout revogável e revogação ao arquivar ou redefinir senha. Bootstrap administrativo
por variáveis de ambiente; nunca credenciais padrão no código. Recuperação por token de
uso único de 30min, respostas neutras, limitação de tentativas e caixa de saída local
apenas em desenvolvimento. Produção exige transporte de e-mail configurado.

Membros: CRUD com arquivamento, busca/filtro, CSV validado no servidor e relatório por
linha, convite/ativação via recuperação, aprovação do cadastro e auditoria. Apenas admin
altera papéis, aprova contas e revisa mudança de e-mail. Líder de célula vê somente sua
célula e solicitações destinadas a ela; demais gestores de membros seguem os papéis atuais.
Dados pastorais privados não aparecem na API pública. Papéis vêm sempre do banco.

Portal: perfil próprio, e-mail novo pendente de revisão sem alterar o login atual,
familiares CRUD e vínculos reais. Cadastros pendentes podem editar perfil/família, mas
não solicitar célula até aprovação. Familiares vinculados contam na capacidade da célula.

ATUALIZAÇÃO AUTORIZADA EM 2026-11-24: o usuário removeu a aprovação de cadastro.
Novos cadastros por senha ou Google recebem acesso de membro comum imediatamente.
A regra antiga de aprovação de conta acima foi substituída. A liderança continua
aprovando vínculos/transferências de célula; papéis administrativos continuam restritos.
Incluir Google OIDC com code/PKCE/state/nonce, assinatura JWT/issuer/audience/expiração
verificados, associação por subject e proteção contra vinculação apenas por e-mail.
Credenciais OAuth ainda não existem; usuário pediu deixar a configuração documentada.

Células: cadastro/edição/arquivamento, líder, capacidade, membros/famílias, solicitação
e revisão, transferência atômica, prevenção de duplicidade/lotação. Arquivamento bloqueado
com pessoas vinculadas. Pedidos de expansão persistidos e acompanhados pela liderança.

Alternativas consideradas: PostgreSQL hospedado exigiria credenciais e infraestrutura
não disponíveis; JSON não garante transações/integridade. SQLite mantém o teste local
autossuficiente e oferece integridade relacional. Migração para PostgreSQL é trabalho futuro.

Não implementar fases 5 a 13. Dados demonstrativos desses módulos devem ser identificados.
Testes reais de serviço/banco, autorização e isolamento, além de build/lint e teste HTTP.
