# Shader Studio

[Español](README.md) · [English](README.en.md) · [Português (Brasil)](README.pt-BR.md)

Aplicación web local para aplicar shaders de `.frag` de FNF o `.gdshader` de Godot a una imagen y exportar el resultado como PNG o WebP animado. 

![Interfaz de Shader Studio](docs/capturas/01-interfaz-general.png)

## Índice

1. [Requisitos](#requisitos)
2. [Cómo abrir la aplicación](#cómo-abrir-la-aplicación)
3. [Interfaz](#interfaz)
4. [Flujo de trabajo](#flujo-de-trabajo)
5. [Panel 1 · Shader](#panel-1--shader)
6. [Panel 2 · Imagen / sprite](#panel-2--imagen--sprite)
7. [Panel 3 · Tiempo y lienzo](#panel-3--tiempo-y-lienzo)
8. [Panel 4 · Parámetros](#panel-4--parámetros)
9. [Panel 5 · Salida](#panel-5--salida)
10. [Panel 6 · Exportar](#panel-6--exportar)
11. [Timeline](#timeline)
12. [Vista del lienzo](#vista-del-lienzo)
13. [Formatos compatibles](#formatos-compatibles)
14. [Límites conocidos](#límites-conocidos)
15. [Estructura del proyecto](#estructura-del-proyecto)
16. [Créditos](#créditos)

## Requisitos

- Navegador actualizado con WebGL 2 y WebAssembly: Chrome, Edge, Firefox o Safari recientes.
- Sistema de archivos local.
- La carpeta completa del proyecto. `(Si es con el codigo descargado)` Los decodificadores y el codificador estan en `lib/`.

## Cómo abrir la aplicación

### Directa:
1. Abre el enlace a continuacion [Shader Studio](https://shader-studio-ten.vercel.app/)

### Manual:
1. Descargar o clonar la carpeta del proyecto.
2. Abrir `index.html` con doble clic.
3. El navegador carga la fuente, los ejemplos y los módulos de `lib/` desde el disco.

La aplicación funciona con `file://`. No requiere conexión a internet después de la descarga.

## Interfaz

La ventana se divide en dos columnas.

- **Columna izquierda:** vista del lienzo, indicadores de estado (tamaño, tiempo, sprite, shader, FPS, commit de la página) y timeline.

El último indicador muestra el commit y la fecha de la última actualización de la página. Los datos vienen de la API de GitHub del repositorio. Si no hay red, el indicador no aparece. El número es el último commit de `main`, que es lo que publica Vercel.
- **Columna derecha:** seis paneles numerados que siguen el orden de uso, de la carga del shader a la exportación.

En pantallas de menos de 1020 px las columnas se apilan. La timeline está pensada para pantallas anchas.

El encabezado tiene un selector de idioma: español, inglés y portugués brasileño. La aplicación detecta el idioma del navegador en la primera visita, mantiene el idioma elegido entre sesiones y el botón **Guía** abre la guía en ese idioma.

## Flujo de trabajo

1. Cargar un shader: elegir un preset, abrir un `.frag` o abrir un `.gdshader`.
2. Cargar una imagen, un spritesheet o un spritemap, si el shader lo necesita.
3. Ajustar el tiempo, el tamaño del lienzo y los parámetros.
4. Elegir el fondo y el canal alfa.
5. Exportar `PNG`, `WebP` animado o un `ZIP` con todas las animaciones.

## Panel 1 · Shader

![Panel 1: shader](docs/capturas/02-panel-shader.png)

**Preset.** Lista los ejemplos incluidos (`Fuego`, `Glitch`) y los presets guardados en el navegador.

**Cargar shader…** Abre un archivo `.frag`, `.glsl` o `.gdshader`. El código se copia al editor y se compila. Un `.gdshader` se traduce solo al lenguaje de Flixel antes de compilar.

**Editor.** Muestra el código con resaltado de sintaxis. Se puede editar y aplicar de nuevo.

**Aplicar shader.** Compila el código del editor. Si falla, el mensaje de error indica la línea y el panel no cambia el shader activo.

**Restaurar ejemplo.** Vuelve al código del preset seleccionado.

**Guardar preset.** Guarda el código del editor en el almacenamiento del navegador con el nombre indicado. Los presets no se escriben en el proyecto y se pierden si se borran los datos del sitio.

**GLSL compilado.** Despliegue con el código final, después del preámbulo que agrega la aplicación. En un `.gdshader` muestra la traducción que se compiló.

### Shaders de Godot `.gdshader`

El archivo debe usar `shader_type canvas_item;`. La aplicación traduce el shader a GLSL de Flixel:

| Godot | Se convierte en |
| --- | --- |
| `TEXTURE`, `UV` | `bitmap`, `openfl_TextureCoordv` |
| `COLOR` | Color del cuadro; empieza con la textura |
| `TIME` | `iTime` |
| `TEXTURE_PIXEL_SIZE`, `SCREEN_PIXEL_SIZE` | `1 / openfl_TextureSize` |
| `SCREEN_UV`, `SCREEN_TEXTURE` | UV y textura de la imagen cargada |
| `FRAGCOORD`, `MODULATE`, `VERTEX` | Coordenada, color y posición del quad |
| `texture(...)` | `flixel_texture2D(...)` |

Los `uniform` conservan su nombre y su valor inicial. `hint_range` define el mínimo, el máximo y el paso del control. `source_color` muestra un selector de color. Los `uniform` sin valor inicial arrancan en cero, como en Godot.

Límites de esta traducción:

- Solo `canvas_item`. Un `shader_type` `spatial`, `particles`, `light` o `sky` muestra un error claro.
- `vertex()` y `light()` se ignoran: el lienzo es un quad fijo. Si el shader usaba `varying`, queda en cero.
- `SCREEN_TEXTURE` es la imagen cargada, no el buffer de la pantalla.

<!-- ### Vertex shader `.vert`

Los shaders de escenario de OpenFL usan un `.vert` propio (`openfl_Position`, `openfl_Matrix`, `openfl_TextureCoord`). Para usarlo, arrastrar el archivo `.vert` a la ventana. La aplicación lo combina con el `.frag` activo y avisa si no compila. El botón «Quitar .vert» vuelve al quad de pantalla completa. -->

## Panel 2 · Imagen / sprite

![Panel 2: imagen y sprite](docs/capturas/03-panel-imagen.png)

**Cargar imagen…** Acepta `PNG`, `JPG`, `WebP`, `GIF` y `ASTC`. Al cargar una imagen, el lienzo toma su tamaño.

Un **WebP animado** o un **GIF animado** se abre con todos sus cuadros. La animación se reproduce en la timeline y se puede exportar como WebP animado o como PNG del cuadro actual. Los FPS salen de la duración de los cuadros del archivo.

El GIF se lee con un decodificador propio, así que funciona en cualquier navegador. El WebP animado usa el decodificador del navegador: Chrome 94+, Edge, Firefox 133+ o Safari 27.3+. Si el navegador no lo tiene, se muestra el primer cuadro y el panel avisa.

**¿Dividir la animación?** Aparece al cargar una imagen estática sin XML ni JSON. Corta una tira de spritesheet en partes iguales:

- **Cuadros.** Cantidad de divisiones, de 2 a 240. El texto al lado muestra el tamaño de cada cuadro.
- **Dividir en cuadros.** Corta la imagen. Si el ancho no es divisible, prueba cortar en columna.
- **Volver a la imagen completa.** Deshace la división.

Después de dividir, el panel muestra la animación cuadro por cuadro. Se exporta con **WebP animado** o con **PNG**.

**Quitar.** Elimina la imagen. El lienzo queda transparente.

**Cargar spritesheet (XML + PNG)…** Carga el XML junto con su imagen. Se pueden elegir los dos archivos a la vez o por separado.

**Cargar spritemap (JSON + PNG)…** Carga `Animation.json`, `spritemapN.json` y la imagen del atlas de Adobe Animate. También acepta la carpeta completa.

Con un spritesheet o un spritemap el lienzo dibuja un solo cuadro: el recorte actual del XML o el cuadro armado del atlas. Los controles de animación y cuadro aparecen en el panel.

Los shaders que leen `bitmap` necesitan imagen. Los que no la usan se pueden exportar solos.

## Panel 3 · Tiempo y lienzo

![Panel 3: Tiempo y Lienzo](docs/capturas/04-panel-tiempo.png)

- **Pausa / Reproducir.** Detiene o reanuda el reloj. La barra espaciadora hace lo mismo.
- **t = 0.** Reinicia el tiempo.
- **Velocidad.** De 0× a 3×. No cambia los valores de los parámetros: cambia la velocidad del reloj.
- **Tiempo.** Posición del reloj. La duración depende de la timeline o de la animación cargada.
- **Ancho / Alto.** Tamaño de salida, de 16 a 2048 px por lado.
- **Usar tamaño de la imagen.** Copia las dimensiones de la imagen o del cuadro actual.
- **512×512.** Vuelve a un lienzo cuadrado.
- **Eje Y del shader.** `ShaderToy` usa y = 0 abajo; `Flixel` usa y = 0 arriba.

## Panel 4 · Parámetros

![Panel 5: Parametros](docs/capturas/05-panel-parametros.png)

`(Los de la imagen son solo ejemplos)`

Lista los `uniform` del shader. Cada fila muestra el nombre y el control correspondiente: número, vector, casilla o color.

- Editar un valor actualiza la vista al instante.
- El botón de keyframe de cada fila fija el valor en el tiempo actual. Si ya hay un key en ese tiempo, lo actualiza.
- Los parámetros `bool` e `int` cambian de golpe entre keys; los `float` y `vec` se interpolan.

## Panel 5 · Salida


![Panel 6: salida](docs/capturas/06-panel-salida.png)

- **Fondo.** `Transparente`, `Color sólido` o `Imagen original`.
- **Color del fondo.** Se usa con `Color sólido`.
- **Remover fondo de la imagen.** Vuelve transparente el color elegido, con un borde suave. Útil para quitar el fondo plano de un sprite.

- **Canal alfa:** 
1. `Del shader` usa el alfa que devuelve el shader.
2. `Del cuadro` recorta con el alfa de la imagen original.
3. `Desde el brillo` calcula el alfa a partir del brillo del color.
- **Intensidad del alfa.** Multiplica el alfa antes de recortar.

Si el shader no escribe alfa o devuelve alfa 1 en todo el cuadro, el panel muestra un aviso.

## Panel 6 · Exportar

![Panel 7: exportar](docs/capturas/07-panel-exportar.png)

- **Exportar PNG.** Guarda el cuadro actual con el tamaño del lienzo.
- **FPS.** De 1 a 60.
- **Cuadros.** Cantidad de cuadros del WebP, de 1 a 6000.
- **Exportar WebP animado.** Genera el archivo cuadro por cuadro, con calidad fija de 90.
- **Exportar todas las animaciones (ZIP).** Aparece solo con un spritesheet (XML) o un spritemap (JSON) cargado. Genera un WebP animado por animación de la hoja y los empaqueta en un ZIP.

El resumen indica cuadros, duración, FPS, milisegundos por cuadro y tamaño de salida. Con un shader estático (sin `iTime`) la exportación animada se desactiva.

## Timeline


![Timeline](docs/capturas/08-timeline.png)

- La regla superior marca cuadros y segundos.
- Cada fila corresponde a un parámetro animado. El nombre aparece a la izquierda con un botón `×` para quitar la animación.
- Arrastrar el cursor mueve el tiempo. Arrastrar un key lo mueve en el tiempo.
- `Supr` borra el key seleccionado. «Borrar key» hace lo mismo desde el encabezado.
- **Zoom.** Cambia los píxeles por cuadro, de 3 a 40. «Ajustar» encuadra la timeline completa.

## Vista del lienzo

![Vista del lienzo](docs/capturas/09-vista.png)

- **Rueda del mouse.** Acerca y aleja alrededor del cursor.
- **Arrastrar.** Mueve la imagen.
- **Porcentaje.** Botón para volver al 100 % real: un píxel de la imagen por un píxel de pantalla. El zoom va del 10 % al 2400 %.
- **Ajustar.** Encaja la imagen en el espacio disponible.
- **Botón de tema.** Alterna entre tema oscuro y claro.
- **Doble clic en la vista.** Abre el diálogo de imagen.

La vista muestra los mismos píxeles que se exportan, incluido el canal alfa. A partir del 100 % no se interpola: se ven los píxeles reales.

## Formatos compatibles

<!-- | Vertex shader | `.vert` | Escenario de OpenFL; se arrastra | -->

| Entrada | Extensiones | Notas |
| --- | --- | --- |
| Fragment shader | `.frag`, `.glsl` | Preámbulo de Flixel/OpenFL resuelto |
| Shader de Godot | `.gdshader` | `canvas_item`; se traduce a GLSL de Flixel |
| Imagen | `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` | Cualquier tamaño que entre en memoria |
| Textura | `.astc` | ASTC LDR, decodificado a RGBA |
| Spritesheet | `.xml` + imagen | Formato Sparrow de FNF |
| Spritemap | `Animation.json` + `spritemapN.json` + imagen | Adobe Animate, Codename Engine, Psych con flxanimate |

El `.frag` se compila después de resolver lo que el motor inyecta en FNF: `#pragma header`, `openfl_TextureCoordv`, `openfl_TextureSize`, `flixel_texture2D`, `iTime`, `bitmap` y las variables de `SHADERDATA`. Los shaders escritos para OpenGL de escritorio se adaptan a GLSL ES: conversiones `int` a `float`, loops con tope no constante, inicialización de globales y uniforms con valor por defecto.

Las imágenes `.astc` se decodifican con el mismo decodificador que usan los ports de FNF. La nitidez depende del archivo: los bloques de 10×10 guardan menos detalle que un PNG.

En iPhone y iPad el selector de archivos del sistema no conoce la extensión `.astc` y la descarta. Por eso los campos de archivo incluyen `application/octet-stream` en `accept` (ver `index.html`): sin eso, el `.astc` aparece en gris y no se puede elegir.

## Límites conocidos

- El estudio no lee `#include` ni `#import`: esas líneas se ignoran y el estado lo indica.
- Los shaders que dependen del mouse de ShaderToy usan el centro del lienzo, para que el resultado sea igual al archivado.
- La decodificación de `.astc` grandes bloquea la interfaz durante uno o dos segundos.
- Todo se procesa en memoria. Las animaciones largas consumen RAM hasta terminar la exportación.
- En `.gdshader` no se ejecutan `vertex()` ni `light()`. Los efectos que mueven la geometría no se ven.
- Los presets y el tema se guardan en el navegador, no en el proyecto.

## Estructura del proyecto

```
ShaderStudio/
├── index.html               Interfaz
├── styles.css               Estilos
├── js/
│   ├── core.js              Estado, helpers, reloj y lienzo
│   ├── presets.js           Shaders de ejemplo
│   ├── shaders.js           Vertex de OpenFL y carga de .frag/.vert
│   ├── fragParser.js        .frag a GLSL ES
│   ├── gl.js                WebGL: programa, texturas y render
│   ├── highlight.js         Resaltado del código
│   ├── godotParser.js       .gdshader de Godot
│   ├── shaderApply.js       Aplicar shader y parámetros
│   ├── images.js            Imágenes, WebP/GIF animados, división
│   ├── sheet.js             Spritesheet XML y spritemap JSON
│   ├── presetsStore.js      Presets guardados
│   ├── exportManager.js     PNG, WebP animado y ZIP
│   ├── timelineManager.js   Timeline y keys
│   ├── view.js              Zoom, tema y ciclo de dibujo
│   ├── i18n.js              Traducciones y selector de idioma
│   └── main.js              Eventos, arranque y API pública
├── locales/
│   ├── es.json              Textos en español
│   ├── en.json              Textos en inglés
│   ├── pt-BR.json           Textos en portugués brasileño
│   └── bundle.js            Copia para file:// (generada)
├── tools/
│   └── build-locales.js     Genera locales/bundle.js desde los JSON
├── spritemap.js             Atlas de Adobe Animate
├── font.ttf                 Tipografía
├── windowIcon.png           Icono
├── README.md                Guía en español
├── README.en.md             Guía en inglés
├── README.pt-BR.md          Guía en portugués
└── lib/
    ├── astc.js              Lector de .astc
    ├── astc-wasm.js         Pegamento WebAssembly del decodificador ASTC
    ├── astc-wasm-binary.js  Binario ASTC en base64
    ├── webp-wasm.js         Pegamento WebAssembly de libwebp
    └── webp-wasm-binary.js  Binario de libwebp en base64
```

## Créditos

- Decodificador ASTC: paquete `texture2ddecoder-wasm`.
- Codificador WebP: libwebp compilado a WebAssembly.
- Lectura de spritemaps: reglas de flxanimate y FrameForge (MIT).
- Friday Night Funkin' pertenece a The Funkin' Crew.