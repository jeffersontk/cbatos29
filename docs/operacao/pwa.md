# Aplicativo PWA Atos 29

- Manifesto: `/manifest.webmanifest`, identidade `/`, escopo `/`, início `/portal`, exibição `standalone`.
- Instalação: `/instalar`, acessível em Explorar, no rodapé e no menu do portal. Navegadores compatíveis recebem o botão nativo; no Safari iOS a página orienta Compartilhar → Adicionar à Tela de Início.
- Ícones PNG de 192 e 512 px, além da versão maskable de 512 px com margem segura. O ícone Apple já está em `src/app/apple-icon.png`.
- O site público usa HTTPS no domínio canônico `www.cbatos29.com.br`. No ambiente de desenvolvimento o service worker não é registrado, para preservar o hot reload; testar a instalação com `next build` e `next start`, em localhost ou HTTPS.

## Funcionamento sem conexão

O worker `/sw.js` guarda somente `/offline.html`, `/pwa/offline.js` e os três ícones. Navegações usam a rede e recebem a tela genérica de reconexão apenas quando a requisição falha. Nenhuma resposta de página do portal é gravada nesse cache.

APIs, OAuth, logout, POSTs, Server Actions e RSC não são interceptados. Não há fila de alterações offline, cache de dados pessoais nem permissão de notificações. A instalação não altera as regras de autenticação ou autorização.

## Atualizações

`/sw.js` tem `no-cache, no-store, must-revalidate` e registro com `updateViaCache: none`. A versão nova assume o controle sem forçar recarregamento da página ou interromper formulários. Ao modificar os arquivos offline ou os ícones, incrementar `CACHE_NAME` em `public/sw.js`; a ativação remove apenas caches antigos com o prefixo `atos29-pwa-`.

O cliente também verifica atualizações ao voltar para a página após uma hora. Os arquivos do portal continuam sendo consultados na rede; os dados de produção não dependem da versão do cache PWA.

## Validação

- Testes comportamentais de instalação/ativação, cache público, navegação autenticada online/offline e exclusão das rotas sensíveis: `tests/pwa.test.ts`.
- Os testes HTTP verificam manifesto, ícones, metadados Apple, página de instalação e cabeçalhos do worker.
- A instalação final usa a confirmação do próprio navegador. O aplicativo não é publicado nas lojas nesta etapa.
