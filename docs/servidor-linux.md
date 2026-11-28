# Servidor Linux local

Destino informado pelo usuário: servidor Linux na rede local. A aplicação e o
banco ficam nesse servidor; os computadores e celulares acessam pelo navegador.
Não é necessário hospedar a aplicação ou o banco em nuvem.

## Instalação com Docker Compose

Use uma máquina Linux com Docker Engine e o plugin Compose instalados. Copie o
repositório para uma pasta do servidor. Os comandos abaixo são executados nela:

```sh
cp deploy/server.env.example .env.server
chmod 600 .env.server
# Edite .env.server: endereço interno, administrador e senha única de 10–128 caracteres.
docker compose --env-file .env.server build
docker compose --env-file .env.server run --rm app npm run db:bootstrap
docker compose --env-file .env.server up -d
docker compose --env-file .env.server ps
docker compose --env-file .env.server logs --tail=100 app
```

O exemplo usa o endereço `https://atos29.interno`. Configure o DNS da rede para
resolver esse nome para o IP fixo/reservado do servidor. Para testes em poucos
computadores, uma entrada no arquivo hosts com `IP_DO_SERVIDOR atos29.interno`
tem o mesmo efeito. Altere APP_HOST e APP_BASE_URL juntos se escolher outro nome.

Para login Google, esse nome ilustrativo deve ser substituído por um domínio válido
da igreja apontado ao IP local no DNS interno. Veja [Configuração Google](google-login.md).

Caddy fornece HTTPS com uma autoridade certificadora interna. Exporte o certificado:

```sh
docker compose --env-file .env.server cp proxy:/data/caddy/pki/authorities/local/root.crt ./atos29-ca.crt
```

Instale **apenas o certificado público** como raiz confiável nos dispositivos da
rede que acessarão o sistema. Não copie nem compartilhe a chave privada da
autoridade. Alternativamente, substitua `tls internal` por certificados emitidos
pela infraestrutura de TI já existente. O HTTPS é necessário porque os cookies
de sessão em produção são Secure.

O app não expõe a porta 3000 no host; o acesso passa pelo proxy nas portas 80/443.
Libere essas portas na rede local e mantenha-as sem encaminhamento no roteador
para a internet se o uso deve ser exclusivamente interno. Os serviços reiniciam
automaticamente após falhas/reinício, desde que o serviço Docker inicie com o Linux.

## Persistência e atualização

`community-data` guarda o banco SQLite em `/app/data/community.sqlite` e os materiais
privados da EBD em `/app/data/materials`; `caddy-data`
guarda certificados. Mantenha **uma única instância de app** no servidor. Não escale
réplicas e não coloque o SQLite em compartilhamento NFS/SMB.

Atualize os arquivos do projeto e execute, após um backup:

```sh
docker compose --env-file .env.server build app
docker compose --env-file .env.server up -d app
```

Migrações são aplicadas ao abrir o banco e preservam os registros. Não use
`docker compose down -v`: isso remove os volumes e os dados.

## Backup

```sh
docker compose --env-file .env.server exec -T app npm run db:backup
mkdir -p backups
docker compose --env-file .env.server cp app:/app/data/backups/. ./backups/
```

Agende o backup diariamente pelo cron/systemd e copie-o para outro disco ou máquina
protegida. O comando gera pacotes com banco, materiais e manifesto `complete: true`.
Para restaurar, pare o app, preserve os dados atuais, restaure o banco como
`community.sqlite` e a pasta `materials` do mesmo pacote no volume. Não misture arquivos
WAL/SHM antigos com o banco restaurado. Reinicie e confira cadastros, vínculos e downloads. Faça
esse procedimento primeiro em um volume separado para comprovar a restauração.

## E-mail e primeiros acessos

O administrador criado pelo bootstrap já pode entrar. Membros importados precisam
do envio de e-mail para ativação. Configure `MAIL_WEBHOOK_URL` HTTPS para um adaptador
que envie mensagens pelo servidor SMTP/provedor da igreja. O contrato de JSON está
no README. Recuperação de senha nunca retorna o link ao navegador em produção.

Sem transporte de e-mail, cadastro público com senha e operação administrativa
funcionam, mas recuperação/ativação por e-mail não serão entregues. A caixa local
é exclusiva do desenvolvimento e não substitui o serviço de envio no servidor.

## Validação no servidor

- Confira saúde dos serviços e acesso HTTPS pelo nome interno.
- Entre com o administrador; crie um cadastro, uma célula e um familiar.
- Reinicie o app e confira que os registros continuam presentes.
- Teste login de membro, solicitação/revisão de vínculo e limites de vagas.
- Confira envio/uso único do link de recuperação e execute um teste de restauração.

Os arquivos de implantação foram preparados no ambiente Windows. A instalação e
os certificados precisam ser validados no Linux de destino antes do uso pela igreja.

Os materiais aceitam até 10 MiB por arquivo; o app limita o corpo multipart no servidor.
Se já existir outro proxy na rede, configure nele um limite de upload de pelo menos
11 MiB e preserve Host/Origin e o protocolo encaminhado. O Caddy fornecido usa os
valores do domínio configurado em APP_BASE_URL.

Referências: [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting),
[Docker Compose](https://docs.docker.com/compose/),
[Caddy com certificados locais](https://caddyserver.com/docs/automatic-https#local-https).
