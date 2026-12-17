# Nossos Rolês

App para o casal guardar os lugares que quer conhecer e os que já foi em Presidente Prudente, com valor médio por pessoa, nota de 1 a 5 e um mapa com todos os pinos. Feito para o celular, mas também funciona no navegador do PC.

## Telas

- **Quero ir**: a lista de desejos, com filtros (tipo, faixa de preço) e o botão **Sortear**, que escolhe um lugar pelo tipo e pelo quanto querem gastar. O botão “Fomos” abre o diário.
- **Já fomos**: o histórico, ordenado por nota, data ou preço, com filtro de nota mínima e a **Retrospectiva** do mês (rolês, lugares novos, gasto médio, nota média, favorito, fotos).
- **Diário**: cada visita tem data, a nota de cada um (o app mostra a média do casal), quanto deu por pessoa, comentário e até 6 fotos.
- **Mapa**: cada lugar aparece com o ícone do tipo e o nome; o selo no canto diz se é “quero ir” ou “já fomos”. No PC, a lista fica ao lado do mapa; no celular, em cartões embaixo.
- **Rota**: “Como chegar” no mapa (ou “Rota” nos detalhes) mostra o caminho desde onde você está, de carro, a pé ou de bike, com tempo, distância e passo a passo. As rotas vêm do servidor OSRM gratuito da FOSSGIS (routing.openstreetmap.de), que pede no máximo 1 pedido por segundo. “Navegar” abre o Google Maps para navegação por voz.
- **Informações dos lugares**: quando o OpenStreetMap não tem endereço, o app descobre a rua e o bairro pelo ponto no mapa (Nominatim reverso, 1 pedido por segundo, guardado no aparelho). Em “Completar informações” o casal anota telefone, Instagram, horário, site/cardápio, preço e uma foto, que valem mais que os dados do OpenStreetMap.
- **Tags**: etiquetas próprias do casal (#date, #barato, #aniversário...), usadas nos filtros e no Sortear.
- **Gastos**: cada visita guarda o total que os dois gastaram; a Retrospectiva mostra o total do mês e os últimos 6 meses.
- **Sem internet**: um service worker (`public/sw.js`) guarda o app, o mapa já visto e as fotos da Wikipédia. A lista vem do aparelho ou do cache do Firestore, e o que mudar offline sincroniza depois.
- **Descobrir**: sugestões em Presidente Prudente tiradas do OpenStreetMap, com foto e resumo da Wikipédia quando existem.

## Lista a dois (Firebase)

Sem login, os lugares ficam salvos só no aparelho. Com “Entrar com Google”, a lista vai para o Firestore do projeto `meus-gastos-2a04e` (plano grátis). A primeira pessoa vê um código de 6 letras no botão do canto de cima e a outra digita esse código na mesma tela. O que cada um já tinha salvo entra na lista comum.

- Todas as coleções começam com `roles_` (`roles_users`, `roles_lists`, `roles_invites`), para não mexer nos dados do app antigo.
- As fotos são reduzidas no aparelho e guardadas no próprio Firestore, porque o Firebase Storage agora exige o plano pago.
- As regras de acesso estão em [firebase/firestore.rules](firebase/firestore.rules). Elas devem ser **adicionadas** às regras que já existem no projeto.
- No console do Firebase: Authentication → Método de login → Google ativado, e `lucasfalcao10.github.io` em Domínios autorizados.

## Rodar

```bash
pnpm install
pnpm dev          # app web na 8081
pnpm qr           # QR code para abrir no Expo Go
```

## De onde vêm os dados de mapa

- Sugestões: [Overpass API](https://overpass-api.de) do OpenStreetMap, guardadas no aparelho por 7 dias.
- Endereço → ponto no mapa: [Nominatim](https://nominatim.openstreetmap.org).
- Mapa no navegador: MapLibre com o mapa claro do OpenFreeMap (sem chave). No celular: `react-native-maps` (Apple Maps no iPhone, Google Maps no Android). Um build Android próprio (fora do Expo Go) precisa de uma chave do Google Maps.

Dados © colaboradores do OpenStreetMap (ODbL).

## Publicar

- **Cloudflare Workers (link principal):** `https://nossos-roles.lucas-foguetinho1.workers.dev`. O Cloudflare compila direto do GitHub a cada push na `main`, usando o [wrangler.jsonc](wrangler.jsonc). O build roda `pnpm run build:web` e o deploy roda `npx wrangler deploy`. O Worker no painel precisa se chamar `nossos-roles`.
- **GitHub Pages (link antigo):** `https://lucasfalcao10.github.io/GastoCerto/`, publicado pelo workflow `.github/workflows/pages.yml`.
- O Worker ([worker/index.ts](worker/index.ts)) repassa `/__/auth/*` para `meus-gastos-2a04e.firebaseapp.com`. Assim o login com Google acontece no próprio domínio do app, o que o Safari, o iPhone e os navegadores do WhatsApp e do Instagram exigem. No Google Cloud, o cliente OAuth precisa ter `https://nossos-roles.lucas-foguetinho1.workers.dev/__/auth/handler` como URI de redirecionamento autorizado.
- Cada link guarda a lista do modo sem login separada. Com “Entrar com Google”, a lista é a mesma nos dois.
