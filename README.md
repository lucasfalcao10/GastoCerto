# Nossos Rolês

App para o casal guardar os lugares que quer conhecer e os que já foi em Presidente Prudente, com valor médio por pessoa, nota de 1 a 5 e um mapa com todos os pinos. Feito para o celular, mas também funciona no navegador do PC.

## Telas

- **Quero ir**: a lista de desejos. O botão “Fomos!” move o lugar para o histórico e pede a nota e quanto deu por pessoa.
- **Já fomos**: o histórico, ordenado por nota, data ou preço, com a nota média.
- **Mapa**: todos os lugares com endereço. Laranja é “quero ir”, verde é “já fomos”. Tocando num pino aparece o lugar e o botão “Como chegar”.
- **Descobrir**: sugestões de restaurantes, bares, cafés, doces, parques e cultura em Presidente Prudente, tiradas do OpenStreetMap. Um toque em “Quero ir” coloca o lugar na lista já com a localização.

## Lista a dois

Sem login, os lugares ficam salvos só no aparelho. Com login, ficam no servidor: a primeira pessoa vê um código de 6 letras no botão “Convidar” (canto de cima) e a outra digita esse código na mesma tela. Os lugares que cada um já tinha salvo entram na lista comum.

## Rodar

```bash
pnpm install
pnpm dev          # API na porta 3000 e app web na 8081
pnpm db:push      # cria as tabelas (precisa de DATABASE_URL)
pnpm qr           # QR code para abrir no Expo Go
```

## De onde vêm os dados de mapa

- Sugestões: [Overpass API](https://overpass-api.de) do OpenStreetMap, guardadas no aparelho por 7 dias.
- Endereço → ponto no mapa: [Nominatim](https://nominatim.openstreetmap.org).
- Mapa no navegador: Leaflet com o mapa escuro da CARTO. No celular: `react-native-maps` (Apple Maps no iPhone, Google Maps no Android). Um build Android próprio (fora do Expo Go) precisa de uma chave do Google Maps.

Dados © colaboradores do OpenStreetMap (ODbL).
