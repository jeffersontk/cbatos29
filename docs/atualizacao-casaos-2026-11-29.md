# Atualização da instalação CasaOS — 29/11/2026

## Verificado por SSH como devsite

- Clone: `/srv/apps/site-atos29/codigo`, branch `main`, remoto
  `https://github.com/jeffersontk/cbatos29.git`.
- Antes: `f149d2d`. Clone atualizado por fast-forward para `f043a9a`.
- Referência de retorno: `backup/pre-update-20261129`, no commit anterior.
- HTTP externo `http://100.121.83.15:8091/` respondeu 200 após atualizar o clone.
- Nenhuma imagem foi reconstruída ou container reiniciado nesta intervenção.
- Atualizador: `/usr/local/bin/atualizar-site`, único comando permitido no sudo.
- Dockerfile efetivo: `/srv/apps/site-atos29/build/Dockerfile` (root, Node 22.11).
- Compose efetivo: `/var/lib/casaos/apps/site-atos29/docker-compose.yml`, leitura
  negada para devsite. Docker e administração de outros aplicativos também negados.
- `storage/` está vazia na visão de devsite. Isso NÃO prova que não existam dados
  em volumes ou no container antigo; o administrador precisa verificar e preservar.

## Impedimentos antes de executar sudo atualizar-site

1. O código usa Node 24 e `node:sqlite`. O Dockerfile antigo não é compatível.
2. É necessário conferir o Compose efetivo: imagem usada, volumes, variáveis,
   usuário, rede e proxy. Não sobrescrever o Compose sem essa revisão.
3. A aplicação nova usa cookies Secure em produção. A URL HTTP atual não basta
   para login. Configurar HTTPS interno confiável e APP_BASE_URL correspondente,
   preservando Host/Origin no proxy. Não desativar Secure para contornar isso.
4. Persistir `/app/data` para banco, materiais e backups. O UID/GID 1000 do
   container deve poder escrever. Configurar COMMUNITY_DB_PATH,
   ACTIVITY_MATERIALS_DIR e MAIL_OUTBOX_DIR dentro desse volume.
5. Definir ADMIN_EMAIL/ADMIN_PASSWORD por arquivo de ambiente protegido, fora do
   Git, e executar `npm run db:bootstrap` uma vez na imagem nova com o volume real.
   Não importar .env.local, banco ou senhas de desenvolvimento. Não executar seed
   fictício na instalação real sem solicitação expressa.

## Material pronto para o administrador

Em `/home/devsite/preparacao-site-20261129/` estão um Dockerfile Node 24 compatível
com o contexto usado pelo atualizador e sua lista de exclusões de build.
O administrador pode revisar e instalar os dois como:

```sh
sudo install -m 644 /home/devsite/preparacao-site-20261129/Dockerfile /srv/apps/site-atos29/build/Dockerfile
sudo install -m 644 /home/devsite/preparacao-site-20261129/Dockerfile.dockerignore /srv/apps/site-atos29/build/Dockerfile.dockerignore
```

Antes disso, preservar cópia dos Dockerfiles/Compose atuais, da imagem em uso e
dos dados reais. Esses comandos não configuram o Compose, HTTPS ou bootstrap.
O Compose de referência do repositório e `docs/servidor-linux.md` descrevem os
requisitos, mas não devem substituir automaticamente outros serviços CasaOS.

Após a infraestrutura ajustada: construir imagem, bootstrap, subir somente o
serviço do site e verificar login, sessão, `/api/platform` anônima (401), escrita
e persistência após reinício. Restaurar imagem, configuração e dados compatíveis
se a validação falhar; voltar apenas o código não desfaz migrações de banco.

## Código local

O checkout Windows possui alterações ainda não publicadas (ministérios,
transmissão e outras telas). Elas não foram misturadas à versão do GitHub nem
enviadas nesta etapa. O clone no servidor corresponde ao commit publicado acima.
Os avisos antigos sobre cookie falsificável, senha fixa e API pública correspondem
ao código antigo: no commit novo a sessão é validada no banco, o bootstrap usa
variáveis e `/api/platform` exige autenticação. Isso ainda precisa ser validado
na imagem efetivamente implantada.
