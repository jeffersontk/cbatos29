# Personalização da landing page

Solicitado: limpar a home para Sobre/Doação e oferecer módulo de personalização
no admin. Pix provisório autorizado pelo usuário: 29.654.539/0001-46, sem beneficiário.

## Contrato
- Novo papel não necessário: somente admin acessa /dashboard/landing e /api/landing.
- `LandingSettings` em src/lib/landing/types.ts: siteName,siteSubtitle,aboutLabel,
  aboutTitle,aboutText,address,serviceTimes,imagePreset:'worship'|'building',
  imageId:string|null,imageAlt,primaryColor:string(#RRGGBB),donationEnabled:boolean,
  donationTitle,donationDescription,pixKey,pixBeneficiary,footerText.
- `LandingDocument` {settings:LandingSettings,revision:number,updatedAt:string|null}.
- GET /api/landing => {data:LandingDocument}; PUT {settings,revision} => {data,message}.
- POST /api/landing/image multipart file => {imageId,imageUrl}; GET /api/landing/image/[id]
  público somente imagens referenciadas pela configuração publicada (ou admin).
  Upload é rascunho; salvar configuração publica imagem. Editor usa imageUrl como preview.
- Imagens PNG/JPEG/WebP até5MiB, conteúdo validado com sharp (já dependência do Next),
  reencodar paraWebP e limitar dimensão4096px; persistir BLOB SQLite, incluído no backup.
- Persistência: migração8 landing_settings singleton JSON/revision/updatedAt/updatedBy,
  landing_images(id,mime,bytes BLOB,createdAt). Não guardar arquivos em public nem URLs arbitrárias.
- Serviços src/lib/server/landing.ts exportam getLandingDocument(), saveLanding(token,input),
  uploadLandingImage(token,bytes,mime),getLandingImage(id,token?). Validar sessãoadminatual
  em transação, Origin e tamanho nas APIs; conteúdo textual escapado pelo React.
- Salvar exige revision atual (409 em conflito). Upload não altera revision/publicação.
- Defaults src/lib/landing/defaults.ts `landingDefaults`, importados no cliente semenv.
  getLandingDocument semregistro usa defaults+DONATION_PIX_KEY/BENEFICIARY env opcionais.
- Schema exige campos texto razoáveis, boolean verdadeiro, foto preset/UUIDválidoexistente,
  cor com contraste4.5 contra branco; nenhum HTML/CSS/URL externos arbitrários.
- UI `LandingManagementClient` recebe initialData:LandingDocument, edita formulário,
  escolhe fotos existentes ou upload, feedback e dirty-warning antesde descartar,
  prévia via `LandingContent settings={draft}` (root cria src/components/landing/LandingContent.tsx).
  Formulário chama API. Tela server adminonly, /dashboard/landing linkadmin.
- Alterações valem somente landing; não alterar igreja/endereço da loja em outros módulos.

## Tarefas
- [x] Contratos/defaults e layout Sobre/Doação simples.
- [x] Backend/configuração/upload e testes de autorização, conflito, validação/imagem.
- [x] Editor admin móvel com prévia, upload e publicação explícita.
- [x] Integrar home/nav/footer, seed/fixtures se necessário, documentação.
- [x] Testes/lint/tipos/build/HTTP, backup/migração e verificação visual.

Sem gateway de pagamento; placeholder não oferece botão de copiar como se fosse chave oficial.
Preservar paginação concluída e dados locais. Sem deploy/commit.

