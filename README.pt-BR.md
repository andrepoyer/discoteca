# Discoteca

**Sua coleção de discos, do seu jeito.** A Discoteca é um pequeno app web que funciona em cima da sua coleção no [Discogs](https://www.discogs.com). O Discogs continua sendo o catálogo do *que* cada disco é. A Discoteca guarda tudo que o Discogs não acompanha: *onde* o disco está na estante, quando você ouviu pela última vez, quanto pagou, quando limpou, suas tags e notas. E ainda ajuda a escolher o que tocar hoje.

[Read in English](README.md)

![A coleção como uma parede de capas](docs/screenshots/collection.jpg)

## Por quê

O Discogs é ótimo para catalogar, mas não foi feito para o dia a dia com a coleção. Eu queria algo mais rápido de navegar, mais bonito, e que respondesse perguntas como "onde está aquele disco?", "o que eu não ouço há seis meses?" ou "quanto já gastei com jazz?". Então a Discoteca importa sua coleção do Discogs e acrescenta uma camada que é só sua.

A sincronização **só lê** do Discogs. Nada é alterado na sua conta.

## O que ela faz

### Navegar pela coleção

- Parede de capas ou lista compacta.
- Busca instantânea por artista, título, **nome de faixa**, gravadora, número de catálogo, tags e notas. Busque uma música e o cartão mostra qual faixa bateu. A tecla `/` vai direto para a busca.
- **Já tenho esse?** Na loja ou na feira, leia o código de barras com a câmera do celular (ou digite os números) e veja na hora se o disco já está na coleção.
- Filtros por gênero, estilo, década, formato, estante, tag, país e pasta do Discogs, mais atalhos para favoritos, nunca ouvidos e discos sem estante.
- Ordenação por adicionados recentemente, artista, título, ano, mais ouvidos, há mais tempo sem ouvir, estante ou nota no Discogs.
- Os filtros ficam no endereço da página, então dá para salvar uma busca nos favoritos do navegador.

### Tudo sobre um disco

- Faixas separadas por lado, créditos, código de barras e matriz, notas do lançamento e vídeos.
- Quantas pessoas têm, querem ou estão vendendo no Discogs.
- **Meus dados**: estante e posição, quanto pagou, onde e quando comprou, última limpeza, favorito, tags e notas livres. Salva sozinho enquanto você digita.
- **Audições**: toque em "Ouvi agora" ou registre uma audição antiga com a data. O histórico fica no disco, e uma audição apagada por engano pode ser desfeita.
- Vá para o disco anterior ou o próximo pelas setas, pelo teclado ou deslizando no celular, na ordem da tela de onde você veio. **Compartilhar** envia o link do disco.

### Suas pastas do Discogs viram estantes

Se você já usa pastas do Discogs como lugares físicos ("Estante 1", "Caixote", "Sala"), a Discoteca usa a pasta como estante automaticamente. Mudou o disco de pasta no Discogs? A estante atualiza na próxima sincronização. Se você digitar uma estante no app, ela vale mais que a pasta.

A tela **Estantes** mostra cada estante como uma prateleira de capas, na ordem da posição, para achar o disco no móvel.

### O que tocar hoje?

Deixe a coleção escolher. Dá para restringir por gênero, estilo, década, estante, tag ou "sem ouvir há 3+ meses". O app mostra de qual estante tirar o disco e registra a audição com um toque.

Marque discos para **ouvir depois** e eles ficam numa fila nesta tela; o sorteio pode sair só da fila. Ouvir um disco tira ele da fila.

### Números

Discos por década, gênero, estilo, artista, gravadora, país, formato e estante. Também mostra:
- mais ouvidos, audições por mês e ouvidos recentemente;
- total investido e valor estimado da coleção no Discogs;
- quanto da coleção já tem estante.

Clique em qualquer barra para ver aqueles discos.

Também tem números de escuta: sequência de dias ouvindo, audições por dia da semana, os gêneros que você mais ouve (por audição, não por quantidade de discos) e os discos há mais tempo sem ouvir. Tudo que é seu pode ser exportado em CSV ou JSON na tela Sincronizar.

### No celular

O layout funciona no celular e dá para adicionar à tela inicial como um app. Suas anotações ficam no servidor, então celular e computador mostram sempre o mesmo. O app guarda no aparelho a última coleção que viu, então abre na hora, até sem internet, e depois busca só o que mudou.

### Na TV

Abra o site com `?tv=1` (ou pelo navegador da TV) e ele entra num modo de controle remoto: as setas andam entre os discos, OK abre, Voltar fecha. Para TVs Samsung, a pasta `tv/` tem um app Tizen com ícone próprio: `python tv/build.py https://seu-site` monta o pacote.

### Inglês e português

O app segue o idioma do navegador (inglês ou português do Brasil), e dá para trocar em Sincronizar → Preferências, onde também fica a moeda dos preços. Traduções para outros idiomas são bem-vindas: elas ficam em [`public/js/i18n.js`](public/js/i18n.js).

## Como a sincronização funciona

1. Você cria um token pessoal no Discogs e entrega ao seu servidor da Discoteca.
2. O seu **navegador** busca a coleção na API do Discogs, respeitando o limite de pedidos, e o servidor guarda.
   - A lista de discos chega em segundos.
   - As faixas e os créditos de cada disco vêm depois, a uns 50 discos por minuto na primeira vez.
   - Dá para usar o app enquanto isso.
3. As próximas sincronizações só buscam o que mudou. O app também sincroniza sozinho quando você abre e a última sincronização tem mais de um dia.

Discos que você tirar do Discogs somem da Discoteca na próxima sincronização. Suas anotações deles continuam guardadas.

## Rodar a sua

A Discoteca foi feita para cada pessoa hospedar a própria cópia, protegida por uma senha que ela mesma escolhe. Ela roda em **Cloudflare Workers** com banco **D1** e cabe no plano grátis. Não tem etapa de build nem dependências em produção; a única dependência de desenvolvimento é o [Wrangler](https://developers.cloudflare.com/workers/wrangler/).

<details>
<summary>A versão curta, para quem já conhece o Wrangler</summary>

```bash
npm install
npx wrangler d1 create discoteca        # coloque o database_id que aparecer no wrangler.jsonc
npm run db:remote                       # cria as tabelas
npm run deploy
npx wrangler secret put DISCOGS_TOKEN   # de discogs.com/settings/developers
npx wrangler secret put APP_PASSWORD    # a senha para entrar no app
```

Para rodar no computador, copie `.dev.vars.example` para `.dev.vars`, preencha e rode `npm run db:local` e `npm run dev`.

</details>

Hospedar em outro lugar exige adaptar a pasta `worker/`. A interface em `public/` é HTML, CSS e JavaScript puro.

## Mostrar a coleção para os amigos (opcional)

Por padrão, o site inteiro pede a senha. Com `PUBLIC_CATALOG` igual a `"true"` no `wrangler.jsonc`, qualquer pessoa com o link pode ver a coleção e usar o sorteio. Ela vê estantes, tags e quantas vezes cada disco foi ouvido, só para leitura.

Números, sincronização e qualquer edição continuam atrás da senha, para você e para quem mais tiver a senha. O visitante nunca recebe o que envolve dinheiro, dados de compra ou anotações pessoais: quanto pagou, total investido, valor no Discogs, onde e quando comprou, suas notas e os campos de texto livre do Discogs. No topo fica um botão **Entrar** para os donos.

`SITE_TITLE` define o nome no topo, por exemplo `"Discoteca da Jazz"`. O site pede para os buscadores não o indexarem, então só quem tem o link chega até ele.

## Privacidade

- Cada cópia da Discoteca é sua, atrás da própria senha. Não existe servidor compartilhado nem conta para criar.
- O token do Discogs fica guardado como segredo no servidor. Ele só é entregue a aparelhos que entraram com a senha, porque quem fala com o Discogs é o navegador.
- Nada é enviado para lugar nenhum além do seu servidor e da API do Discogs.

## Licença

[GPL-3.0](LICENSE). Você pode usar, estudar, modificar e compartilhar. Se distribuir uma versão modificada, compartilhe o código dela sob a mesma licença.

A Discoteca não tem ligação com o Discogs, nem é endossada ou patrocinada por ele. Ela usa a API do Discogs, e os dados dos discos são fornecidos pelo Discogs. "Discogs" é marca registrada da Zink Media, LLC.
