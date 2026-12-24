# Peleja dos Cabeçudos

Futebol de cabeçudos, um contra um, no navegador. Dá para entrar em campo com o SAEP, com clubes e seleções, ganhando só na bola, ou com os personagens do folclore e seus poderes. São 18 estádios e 8 campos do folclore, cada um com quique, rolagem e vento próprios.

Não tem instalação, dependência nem etapa de build: é HTML, CSS e JavaScript.

## Como abrir

Dois cliques em `index.html`. Se preferir um servidor local, rode na pasta do jogo e abra `http://localhost:8000`:

```
python -m http.server 8000
```

O progresso fica salvo no navegador de quem joga.

## Publicar na Vercel

Não há build para configurar: `vercel.json` já cuida disso, e `.vercelignore` só deixa subir o que o jogo usa.

- **Pelo GitHub:** suba o repositório, entre em vercel.com, escolha **Add New > Project**, importe o repositório e clique em **Deploy** sem mudar nada. Depois disso, cada push na branch principal publica uma versão nova.
- **Pelo terminal**, na pasta do jogo: `npx vercel` na primeira vez (faz o login e publica) e `npx vercel --prod` nas seguintes.

Depois da primeira publicação, para o link aparecer com imagem no WhatsApp, troque `img/capa.jpg` pelo endereço completo (`https://seu-endereco/img/capa.jpg`) nas linhas `og:image` e `twitter:image` do `index.html` e publique de novo.

Imagens e sons ficam guardados por um dia no navegador de quem joga. Se trocar um deles mantendo o nome, a versão nova pode demorar esse tempo para aparecer.

As fotos em `assets/` não vão para a Vercel nem para o Git (`.vercelignore` e `.gitignore`).

## Comandos

| Ação | Uma pessoa | Duas no mesmo teclado | Controle |
|---|---|---|---|
| Andar | `←` `→` ou `A` `D` | `A` `D` e `←` `→` | direcional |
| Pular | `↑` ou `W` | `W` e `↑` | A |
| Chutar | `Espaço`, `X` ou `J` | `F` e `L` | X |
| Arranque | `Shift`, `↓` ou `S` | `S` e `↓` | B |
| Poder | `C`, `Z` ou `K` | `G` e `K` | Y |
| Pausa | `Esc` ou `P` | `Esc` ou `P` | Start |

No celular, os botões aparecem na tela. As teclas podem ser trocadas em Ajustes.

- Chute segurando a direção do gol: sai rasteiro e mergulha. Segurando para trás: sai por cobertura e flutua.
- Cabeçada no pulo sai mais forte e aceita a mesma mira.
- Dois toques na mesma direção também dão o arranque.

## Modos

- **Só na bola, sem poder:** Futebol Raiz (monte o confronto e escolha o estádio) e Copa dos Times (oito times, três jogos, uma taça).
- **Com os poderes do folclore:** Arcade, Torneio, Liga, Copa do Sertão, Sobrevivência, Briga, Assombração, Encantaria e Amistoso.
- **Com outra pessoa:** Dois jogadores, no mesmo teclado ou com controles, e Online. No Online você manda um link, a outra pessoa devolve uma resposta, você cola essa resposta e a sala abre nas duas telas, sem cadastro. Os navegadores se ligam direto um no outro. A opção "Longe, pela internet" consulta um servidor STUN público para descobrir o endereço de cada lado, e redes muito fechadas podem barrar a ligação.
- **Treino:** as lições dos comandos, em dois minutos.

Quem é de time não tem poder. Se alguém de time entra em campo, ninguém usa poder na partida.

## Trocar nomes, atributos e uniformes

Tudo fica em `js/times.js`. Cada pessoa é uma linha:

```js
J('saep_silas', 'Silas', 'Silas', [7, 7, 6, 6, 7, 6], 'Completo: faz de tudo um pouco', { camisa: 10 }),
// id            nome     no placar  atributos          descrição                          número
```

- **Atributos**, de 1 a 10, nesta ordem: velocidade, chute, pulo, arranque, efeito e fôlego. A soma de cada pessoa fica entre 37 e 41; mantenha perto disso para o jogo continuar equilibrado.
- **Uniforme:** no começo de cada time estão o desenho da camisa (`liso`, `v`, `h`, `peito`, `faixa`, `meio` ou `mangas`), as cores e o segundo uniforme (`fora`), usado quando as camisas são parecidas.
- **Estádios:** no mesmo arquivo, `quique`, `atrito`, `rolo`, `vento` e `grav` mudam o jeito da bola em cada um.
- **Não troque o `id`** de quem já existe: ele liga a pessoa ao rosto dela e ao progresso salvo.

## Imagens

| Arquivo | O que é |
|---|---|
| `img/cabecas/<id>.webp` | rosto usado em campo, em quatro quadros: calma, piscada, grito e dor |
| `img/rostos.webp` | os mesmos rostos, pequenos, para os menus |
| `img/campos/<id>.webp` e `img/miniaturas.webp` | fundo de cada campo e a versão pequena |
| `img/escudos.webp` | escudos dos times |
| `img/pecas.webp` | corpos, chuteiras, mascotes e ícones |

As medidas de recorte estão em `js/arte-dados.js`. Para trocar um rosto, mantenha o tamanho da imagem e a posição dos quadros, e troque também o rosto pequeno. As fotos em `assets/img` são só a referência do SAEP; o jogo não carrega essa pasta.

## Onde mexer no código

- **Simulação** (roda sem tela, em passos de 1/120 s): `physics.js`, `ball.js`, `player.js`, `ai.js`, `abilities.js`, `match.js`
- **Desenho:** `arte.js`, `estadio.js`, `festa.js`, `renderer.js`, `fx.js`, `placar.js`
- **Modos e progresso:** `modes.js`, `progression.js`
- **Telas:** `ui.js`, `screens.js`, `menuart.js`, `css/estilo.css`
- **Som:** `audio.js`, `sons-dados.js` (torcida e efeitos) e a pasta `som/` (músicas; autores e licenças em `som/CREDITOS.md`)
- **Online:** `multiplayer.js`, `netcode.js`

Os arquivos carregam na ordem em que aparecem no `index.html`.

## Nomes, imagem e marcas

Os nomes de atletas, clubes, seleções e estádios são reais e aparecem como homenagem. O projeto não tem ligação com nenhum deles, e os escudos foram desenhados para o jogo: não são os oficiais. Uso comercial, como vender, colocar anúncio ou publicar em loja, pede licença de quem tem os direitos de nome, imagem e marca. As caricaturas do SAEP partiram de fotos de pessoas: combine com cada uma antes de publicar.
