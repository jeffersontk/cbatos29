# Cadastro e login com Google

O cadastro é liberado automaticamente como **membro comum**, tanto por Google quanto
por e-mail/senha. Acesso de administração/liderança continua sendo atribuído pelo admin.
Solicitações de célula continuam dependendo da revisão da liderança da célula.

## Configurar as credenciais

1. Crie ou escolha um projeto no [Google Cloud Console](https://console.cloud.google.com/).
2. Em Google Auth Platform, configure nome do aplicativo, contato, público e tela de
   consentimento. Durante testes, cadastre as contas de teste quando solicitado.
3. Crie um cliente OAuth do tipo **Aplicativo da Web**.
4. Cadastre a URI de redirecionamento exata usada pela aplicação:
   - Desenvolvimento: `http://localhost:3000/auth/google/callback`.
   - Servidor: `https://SEU_DOMINIO_VALIDO/auth/google/callback`.
5. Preencha no `.env.local` (desenvolvimento) ou `.env.server` (Linux):

```dotenv
GOOGLE_CLIENT_ID=cliente-obtido-no-console.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=segredo-obtido-no-console
# Opcional se APP_BASE_URL já corresponde ao endereço acessado:
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
```

Não use `NEXT_PUBLIC_` para essas variáveis. Não envie o segredo ao navegador nem
publique os arquivos de ambiente. Após alterar, reinicie o servidor; no Docker:

```sh
docker compose --env-file .env.server up -d --force-recreate app
```

Sem credenciais, o cadastro por senha permanece disponível e a interface informa
que a opção Google está em configuração. Não existe modo de Google simulado.

## Particularidade do servidor na rede local

O servidor pode permanecer na rede local, mas as regras de redirecionamento do Google
exigem um domínio válido com sufixo público e HTTPS, com exceção de localhost para
desenvolvimento. `atos29.interno` e endereços IP privados não servem como callback
de um cliente Web Google.

Use um domínio ou subdomínio que a igreja controla e configure o DNS interno para
apontá-lo ao IP local do servidor. Os navegadores precisam confiar no certificado
HTTPS. O app não precisa ser publicado na internet para esse fluxo: o navegador
deve alcançar o callback na rede, e navegador/servidor precisam acessar os serviços
Google pela internet para autenticação, troca de código e verificação de chaves.

Ajuste juntos `APP_HOST`, `APP_BASE_URL`, `GOOGLE_REDIRECT_URI` e a URI cadastrada no
Google Cloud. Evite acessar alternadamente por IP, localhost e domínio: o estado do
login fica associado ao navegador e à origem em que foi iniciado.

## Contas já cadastradas

- Primeiro acesso com um Google novo cria conta comum e abre o portal.
- Se o e-mail já está cadastrado, entre primeiro com sua senha ou use a ativação por
  e-mail. No perfil, escolha **Conectar conta Google** e autorize a mesma conta de e-mail.
- A aplicação não conecta automaticamente contas por coincidência de e-mail.
- Depois da conexão, a identidade Google é reconhecida pelo identificador único do
  provedor, mesmo se o e-mail exibido pelo provedor mudar. A mudança do e-mail local
  continua seguindo o fluxo de revisão existente.
- Contas arquivadas não são reativadas ao tentar login com Google.
- O telefone e o bairro não vêm do Google: complete-os no perfil após entrar.

O fluxo solicita somente `openid email profile`. Não solicita acesso ao Drive,
Gmail ou agenda e não armazena tokens de acesso/refresh para usar APIs Google.
O código retornado é trocado no servidor; state, nonce e PKCE protegem o retorno.

## Verificar após configurar

1. Entre pelo mesmo endereço cadastrado no Google Cloud.
2. Clique Continuar com Google e autorize uma conta de teste.
3. Confira o portal, o perfil criado e o papel comum sem aprovação manual.
4. Saia e entre novamente para conferir que o cadastro não foi duplicado.
5. Teste a conexão com uma conta já existente pelo perfil e uma tentativa cancelada.

Sem as credenciais reais, testes locais verificam o banco, os tokens, o estado e as
regras de associação; a autorização real na tela Google precisa ser validada após
essa configuração.

Referências oficiais:
[OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect),
[regras de URI](https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation).
