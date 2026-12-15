# Shader Studio

[Español](README.md) · [English](README.en.md) · [Português (Brasil)](README.pt-BR.md)

Aplicativo web local para aplicar shaders `.frag` do FNF ou `.gdshader` do Godot a uma imagem e exportar o resultado como PNG ou WebP animado.

![Interface do Shader Studio](docs/capturas/01-interfaz-general.png)

## Índice

1. [Requisitos](#requisitos)
2. [Como abrir o aplicativo](#como-abrir-o-aplicativo)
3. [Interface](#interface)
4. [Fluxo de trabalho](#fluxo-de-trabalho)
5. [Painel 1 · Shader](#painel-1--shader)
6. [Painel 2 · Imagem / sprite](#painel-2--imagem--sprite)
7. [Painel 3 · Tempo e tela](#painel-3--tempo-e-tela)
8. [Painel 4 · Parâmetros](#painel-4--parâmetros)
9. [Painel 5 · Saída](#painel-5--saída)
10. [Painel 6 · Exportar](#painel-6--exportar)
11. [Timeline](#timeline)
12. [Vista da tela](#vista-da-tela)
13. [Formatos compatíveis](#formatos-compatíveis)
14. [Limites conhecidos](#limites-conhecidos)
15. [Estrutura do projeto](#estrutura-do-projeto)
16. [Créditos](#créditos)

## Requisitos

- Navegador atualizado com WebGL 2 e WebAssembly: Chrome, Edge, Firefox ou Safari recentes.
- Sistema de arquivos local.
- A pasta completa do projeto. `(Se for com o código baixado)` Os decodificadores e o codificador estão em `lib/`.

## Como abrir o aplicativo

### Direto:
1. Abra o link abaixo [Shader Studio](https://shader-studio-ten.vercel.app/)

### Manual:
1. Baixe ou copie a pasta do projeto.
2. Abra `index.html` com dois cliques.
3. O navegador carrega a fonte, os exemplos e os módulos de `lib/` do disco.

O aplicativo funciona com `file://`. Não precisa de conexão com a internet depois do download.

## Interface

A janela é dividida em duas colunas.

- **Coluna esquerda:** vista da tela, indicadores de estado (tamanho, tempo, sprite, shader, FPS, commit da página) e timeline.

O último indicador mostra o commit e a data da última atualização da página. Os dados vêm da API do GitHub do repositório. Se não houver rede, o indicador não aparece. O número é o último commit de `main`, que é o que a Vercel publica.

- **Coluna direita:** seis painéis numerados que seguem a ordem de uso, do carregamento do shader até a exportação.

Em telas menores que 1020 px as colunas ficam uma abaixo da outra. A timeline foi pensada para telas largas.

No cabeçalho está o seletor de idioma: espanhol, inglês e português do Brasil. O aplicativo detecta o idioma do navegador na primeira visita, mantém o idioma escolhido entre sessões e o botão **Guia** abre a guia nesse idioma.

## Fluxo de trabalho

1. Carregar um shader: escolher um preset, abrir um `.frag` ou abrir um `.gdshader`.
2. Carregar uma imagem, um spritesheet ou um spritemap, se o shader precisar.
3. Ajustar o tempo, o tamanho da tela e os parâmetros.
4. Escolher o fundo e o canal alfa.
5. Exportar `PNG`, `WebP` animado ou um `ZIP` com todas as animações.

## Painel 1 · Shader

![Painel 1: shader](docs/capturas/02-panel-shader.png)

**Preset.** Lista os exemplos incluídos (`Fuego`, `Glitch`) e os presets salvos no navegador.

**Carregar shader…** Abre um arquivo `.frag`, `.glsl` ou `.gdshader`. O código é copiado para o editor e compilado. Um `.gdshader` é traduzido automaticamente para a linguagem do Flixel antes de compilar.

**Editor.** Mostra o código com destaque de sintaxe. Pode ser editado e aplicado de novo.

**Aplicar shader.** Compila o código do editor. Se falhar, a mensagem de erro indica a linha e o painel não troca o shader ativo.

**Restaurar exemplo.** Volta ao código do preset selecionado.

**Salvar preset.** Salva o código do editor no armazenamento do navegador com o nome indicado. Os presets não são gravados no projeto e se perdem se os dados do site forem apagados.

**GLSL compilado.** Lista com o código final, depois do preâmbulo que o aplicativo adiciona. Em um `.gdshader` mostra a tradução que foi compilada.

### Shaders do Godot `.gdshader`

O arquivo deve usar `shader_type canvas_item;`. O aplicativo traduz o shader para GLSL do Flixel:

| Godot | Vira |
| --- | --- |
| `TEXTURE`, `UV` | `bitmap`, `openfl_TextureCoordv` |
| `COLOR` | Cor do quadro; começa com a textura |
| `TIME` | `iTime` |
| `TEXTURE_PIXEL_SIZE`, `SCREEN_PIXEL_SIZE` | `1 / openfl_TextureSize` |
| `SCREEN_UV`, `SCREEN_TEXTURE` | UV e textura da imagem carregada |
| `FRAGCOORD`, `MODULATE`, `VERTEX` | Coordenada, cor e posição do quad |
| `texture(...)` | `flixel_texture2D(...)` |

Os `uniform` mantêm o nome e o valor inicial. `hint_range` define o mínimo, o máximo e o passo do controle. `source_color` mostra um seletor de cor. Os `uniform` sem valor inicial começam em zero, como no Godot.

Limites dessa tradução:

- Só `canvas_item`. Um `shader_type` `spatial`, `particles`, `light` ou `sky` mostra um erro claro.
- `vertex()` e `light()` são ignorados: a tela é um quad fixo. Se o shader usava `varying`, ele fica em zero.
- `SCREEN_TEXTURE` é a imagem carregada, não o buffer da tela.

<!-- ### Vertex shader `.vert`

Os shaders de cenário do OpenFL usam um `.vert` próprio (`openfl_Position`, `openfl_Matrix`, `openfl_TextureCoord`). Para usar, arraste o arquivo `.vert` para a janela. O aplicativo o combina com o `.frag` ativo e avisa se não compilar. O botão «Remover .vert» volta ao quad de tela cheia. -->

## Painel 2 · Imagem / sprite

![Painel 2: imagem e sprite](docs/capturas/03-panel-imagen.png)

**Carregar imagem…** Aceita `PNG`, `JPG`, `WebP`, `GIF` e `ASTC`. Ao carregar uma imagem, a tela assume o tamanho dela.

Um **WebP animado** ou um **GIF animado** abre com todos os seus quadros. A animação é reproduzida na timeline e pode ser exportada como WebP animado ou como PNG do quadro atual. Os FPS saem da duração dos quadros do arquivo.

O GIF é lido com um decodificador próprio, então funciona em qualquer navegador. O WebP animado usa o decodificador do navegador: Chrome 94+, Edge, Firefox 133+ ou Safari 27.3+. Se o navegador não tiver, o primeiro quadro é mostrado e o painel avisa.

**Dividir a animação?** Aparece ao carregar uma imagem estática sem XML nem JSON. Corta uma tira de spritesheet em partes iguais:

- **Quadros.** Quantidade de divisões, de 2 a 240. O texto ao lado mostra o tamanho de cada quadro.
- **Dividir em quadros.** Corta a imagem. Se a largura não for divisível, tenta cortar em coluna.
- **Voltar à imagem completa.** Desfaz a divisão.

Depois de dividir, o painel mostra a animação quadro por quadro. É exportada com **WebP animado** ou com **PNG**.

**Remover.** Apaga a imagem. A tela fica transparente.

**Carregar spritesheet (XML + PNG)…** Carrega o XML junto com a imagem. Os dois arquivos podem ser escolhidos juntos ou separados.

**Carregar spritemap (JSON + PNG)…** Carrega `Animation.json`, `spritemapN.json` e a imagem do atlas do Adobe Animate. Também aceita a pasta completa.

Com um spritesheet ou um spritemap a tela desenha um só quadro: o recorte atual do XML ou o quadro montado do atlas. Os controles de animação e quadro aparecem no painel.

Os shaders que leem `bitmap` precisam de imagem. Os que não usam podem ser exportados sozinhos.

## Painel 3 · Tempo e tela

![Painel 3: Tempo e Tela](docs/capturas/04-panel-tiempo.png)

- **Pausar / Reproduzir.** Para ou retoma o relógio. A barra de espaço faz o mesmo.
- **t = 0.** Reinicia o tempo.
- **Velocidade.** De 0× a 3×. Não muda os valores dos parâmetros: muda a velocidade do relógio.
- **Tempo.** Posição do relógio. A duração depende da timeline ou da animação carregada.
- **Largura / Altura.** Tamanho de saída, de 16 a 2048 px por lado.
- **Usar tamanho da imagem.** Copia as dimensões da imagem ou do quadro atual.
- **512×512.** Volta a uma tela quadrada.
- **Eixo Y do shader.** `ShaderToy` usa y = 0 embaixo; `Flixel` usa y = 0 em cima.

## Painel 4 · Parâmetros

![Painel 5: Parâmetros](docs/capturas/05-panel-parametros.png)

`(Os da imagem são só exemplos)`

Lista os `uniform` do shader. Cada linha mostra o nome e o controle correspondente: número, vetor, caixa de seleção ou cor.

- Editar um valor atualiza a vista na hora.
- O botão de keyframe de cada linha fixa o valor no tempo atual. Se já houver um key nesse tempo, o atualiza.
- Os parâmetros `bool` e `int` mudam de uma vez entre keys; os `float` e `vec` são interpolados.

## Painel 5 · Saída

![Painel 6: saída](docs/capturas/06-panel-salida.png)

- **Fundo.** `Transparente`, `Cor sólida` ou `Imagem original`.
- **Cor do fundo.** Usada com `Cor sólida`.
- **Remover fundo da imagem.** Deixa transparente a cor escolhida, com uma borda suave. Útil para tirar o fundo plano de um sprite.

- **Canal alfa:**
1. `Do shader` usa o alfa que o shader devolve.
2. `Do quadro` recorta com o alfa da imagem original.
3. `Pelo brilho` calcula o alfa a partir do brilho da cor.
- **Intensidade do alfa.** Multiplica o alfa antes de recortar.

Se o shader não escreve alfa ou devolve alfa 1 em todo o quadro, o painel mostra um aviso.

## Painel 6 · Exportar

![Painel 7: exportar](docs/capturas/07-panel-exportar.png)

- **Exportar PNG.** Salva o quadro atual com o tamanho da tela.
- **FPS.** De 1 a 60.
- **Quadros.** Quantidade de quadros do WebP, de 1 a 6000.
- **Exportar WebP animado.** Gera o arquivo quadro por quadro, com qualidade fixa de 90.
- **Exportar todas as animações (ZIP).** Aparece só com um spritesheet (XML) ou um spritemap (JSON) carregado. Gera um WebP animado por animação da folha e os empacota em um ZIP.

O resumo indica quadros, duração, FPS, milissegundos por quadro e tamanho de saída. Com um shader estático (sem `iTime`) a exportação animada é desativada.

## Timeline

![Timeline](docs/capturas/08-timeline.png)

- A régua superior marca quadros e segundos.
- Cada linha corresponde a um parâmetro animado. O nome aparece à esquerda com um botão `×` para remover a animação.
- Arrastar o cursor move o tempo. Arrastar um key o move no tempo.
- `Del` apaga o key selecionado. «Apagar key» faz o mesmo pelo cabeçalho.
- **Zoom.** Muda os pixels por quadro, de 3 a 40. «Ajustar» enquadra a timeline inteira.

## Vista da tela

![Vista da tela](docs/capturas/09-vista.png)

- **Roda do mouse.** Aproxima e afasta ao redor do cursor.
- **Arrastar.** Move a imagem.
- **Porcentagem.** Botão para voltar a 100 % real: um pixel da imagem por um pixel da tela. O zoom vai de 10 % a 2400 %.
- **Ajustar.** Ajusta a imagem ao espaço disponível.
- **Botão de tema.** Alterna entre tema escuro e claro.
- **Dois cliques na vista.** Abre a caixa de imagem.

A vista mostra os mesmos pixels que são exportados, incluindo o canal alfa. A partir de 100 % não interpola: mostram-se os pixels reais.

## Formatos compatíveis

<!-- | Vertex shader | `.vert` | Cenário do OpenFL; é arrastado | -->

| Entrada | Extensões | Notas |
| --- | --- | --- |
| Fragment shader | `.frag`, `.glsl` | Preâmbulo do Flixel/OpenFL resolvido |
| Shader do Godot | `.gdshader` | `canvas_item`; é traduzido para GLSL do Flixel |
| Imagem | `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` | Qualquer tamanho que caiba na memória |
| Textura | `.astc` | ASTC LDR, decodificado para RGBA |
| Spritesheet | `.xml` + imagem | Formato Sparrow do FNF |
| Spritemap | `Animation.json` + `spritemapN.json` + imagem | Adobe Animate, Codename Engine, Psych com flxanimate |

O `.frag` é compilado depois de resolver o que o motor injeta no FNF: `#pragma header`, `openfl_TextureCoordv`, `openfl_TextureSize`, `flixel_texture2D`, `iTime`, `bitmap` e as variáveis de `SHADERDATA`. Shaders escritos para OpenGL de desktop são adaptados ao GLSL ES: conversões `int` para `float`, loops com limite não constante, inicialização de globais e uniforms com valor padrão.

As imagens `.astc` são decodificadas com o mesmo decodificador usado pelos ports do FNF. A nitidez depende do arquivo: blocos de 10×10 guardam menos detalhe que um PNG.

No iPhone e no iPad o seletor de arquivos do sistema não conhece a extensão `.astc` e a descarta. Por isso os campos de arquivo incluem `application/octet-stream` em `accept` (ver `index.html`): sem isso, o `.astc` aparece em cinza e não pode ser escolhido.

## Limites conhecidos

- O estúdio não lê `#include` nem `#import`: essas linhas são ignoradas e o estado avisa.
- Os shaders que dependem do mouse do ShaderToy usam o centro da tela, para que o resultado seja igual ao arquivado.
- A decodificação de `.astc` grandes bloqueia a interface por um ou dois segundos.
- Tudo é processado na memória. Animações longas consomem RAM até o fim da exportação.
- Em `.gdshader` não são executados `vertex()` nem `light()`. Os efeitos que movem a geometria não aparecem.
- Os presets e o tema são salvos no navegador, não no projeto.

## Estrutura do projeto

```
ShaderStudio/
├── index.html               Interface
├── styles.css               Estilos
├── js/
│   ├── core.js              Estado, helpers, relógio e tela
│   ├── presets.js           Shaders de exemplo
│   ├── shaders.js           Vertex do OpenFL e carga de .frag/.vert
│   ├── fragParser.js        .frag para GLSL ES
│   ├── gl.js                WebGL: programa, texturas e render
│   ├── highlight.js         Destaque do código
│   ├── godotParser.js       .gdshader do Godot
│   ├── shaderApply.js       Aplicar shader e parâmetros
│   ├── images.js            Imagens, WebP/GIF animados, divisão
│   ├── sheet.js             Spritesheet XML e spritemap JSON
│   ├── presetsStore.js      Presets salvos
│   ├── exportManager.js     PNG, WebP animado e ZIP
│   ├── timelineManager.js   Timeline e keys
│   ├── view.js              Zoom, tema e ciclo de desenho
│   ├── i18n.js              Traduções e seletor de idioma
│   └── main.js              Eventos, inicialização e API pública
├── locales/
│   ├── es.json              Textos em espanhol
│   ├── en.json              Textos em inglês
│   ├── pt-BR.json           Textos em português do Brasil
│   └── bundle.js            Cópia para file:// (gerada)
├── tools/
│   └── build-locales.js     Gera locales/bundle.js a partir dos JSON
├── spritemap.js             Atlas do Adobe Animate
├── font.ttf                 Tipografia
├── windowIcon.png           Ícone
├── README.md                Guia em espanhol
├── README.en.md             Guia em inglês
├── README.pt-BR.md          Guia em português
└── lib/
    ├── astc.js              Leitor de .astc
    ├── astc-wasm.js         Cola WebAssembly do decodificador ASTC
    ├── astc-wasm-binary.js  Binário ASTC em base64
    ├── webp-wasm.js         Cola WebAssembly do libwebp
    └── webp-wasm-binary.js  Binário do libwebp em base64
```

## Créditos

- Decodificador ASTC: pacote `texture2ddecoder-wasm`.
- Codificador WebP: libwebp compilado para WebAssembly.
- Leitura de spritemaps: regras do flxanimate e do FrameForge (MIT).
- Friday Night Funkin' pertence a The Funkin' Crew.
