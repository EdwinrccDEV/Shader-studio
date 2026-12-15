# Shader Studio

[Español](README.md) · [English](README.en.md) · [Português (Brasil)](README.pt-BR.md)

Local web app to apply `.frag` shaders from FNF or `.gdshader` shaders from Godot to an image and export the result as PNG or animated WebP.

![Shader Studio interface](docs/capturas/01-interfaz-general.png)

## Index

1. [Requirements](#requirements)
2. [How to open the app](#how-to-open-the-app)
3. [Interface](#interface)
4. [Workflow](#workflow)
5. [Panel 1 · Shader](#panel-1--shader)
6. [Panel 2 · Image / sprite](#panel-2--image--sprite)
7. [Panel 3 · Time and canvas](#panel-3--time-and-canvas)
8. [Panel 4 · Parameters](#panel-4--parameters)
9. [Panel 5 · Output](#panel-5--output)
10. [Panel 6 · Export](#panel-6--export)
11. [Timeline](#timeline)
12. [Canvas view](#canvas-view)
13. [Supported formats](#supported-formats)
14. [Known limits](#known-limits)
15. [Project structure](#project-structure)
16. [Credits](#credits)

## Requirements

- Up-to-date browser with WebGL 2 and WebAssembly: recent Chrome, Edge, Firefox or Safari.
- Local file system.
- The full project folder. `(If you use the downloaded code)` The decoders and the encoder are in `lib/`.

## How to open the app

### Direct:
1. Open the link below [Shader Studio](https://shader-studio-ten.vercel.app/)

### Manual:
1. Download or clone the project folder.
2. Open `index.html` with a double click.
3. The browser loads the font, the examples and the modules in `lib/` from disk.

The app works with `file://`. It does not need an internet connection after the download.

## Interface

The window is divided into two columns.

- **Left column:** canvas view, status indicators (size, time, sprite, shader, FPS, page commit) and timeline.

The last indicator shows the commit and the date of the last page update. The data comes from the repository's GitHub API. If there is no network, the indicator does not appear. The number is the last commit of `main`, which is what Vercel publishes.

- **Right column:** six numbered panels that follow the order of use, from loading the shader to exporting.

On screens narrower than 1020 px the columns stack. The timeline is meant for wide screens.

The header has a language selector: Spanish, English and Brazilian Portuguese. The app detects the browser language on the first visit, keeps the chosen language between sessions, and the **Guide** button opens the guide in that language.

## Workflow

1. Load a shader: choose a preset, open a `.frag` or open a `.gdshader`.
2. Load an image, a spritesheet or a spritemap, if the shader needs one.
3. Adjust the time, the canvas size and the parameters.
4. Choose the background and the alpha channel.
5. Export `PNG`, animated `WebP` or a `ZIP` with all the animations.

## Panel 1 · Shader

![Panel 1: shader](docs/capturas/02-panel-shader.png)

**Preset.** Lists the built-in examples (`Fuego`, `Glitch`) and the presets saved in the browser.

**Load shader…** Opens a `.frag`, `.glsl` or `.gdshader` file. The code is copied to the editor and compiled. A `.gdshader` is translated to the Flixel language automatically before compiling.

**Editor.** Shows the code with syntax highlighting. You can edit it and apply it again.

**Apply shader.** Compiles the editor code. If it fails, the error message shows the line and the panel does not change the active shader.

**Restore example.** Goes back to the code of the selected preset.

**Save preset.** Saves the editor code in the browser storage with the given name. Presets are not written to the project and are lost if the site data is cleared.

**Compiled GLSL.** Dropdown with the final code, after the preamble that the app adds. For a `.gdshader` it shows the translation that was compiled.

### Godot shaders `.gdshader`

The file must use `shader_type canvas_item;`. The app translates the shader to Flixel GLSL:

| Godot | Becomes |
| --- | --- |
| `TEXTURE`, `UV` | `bitmap`, `openfl_TextureCoordv` |
| `COLOR` | Frame color; starts with the texture |
| `TIME` | `iTime` |
| `TEXTURE_PIXEL_SIZE`, `SCREEN_PIXEL_SIZE` | `1 / openfl_TextureSize` |
| `SCREEN_UV`, `SCREEN_TEXTURE` | UV and texture of the loaded image |
| `FRAGCOORD`, `MODULATE`, `VERTEX` | Coordinate, color and position of the quad |
| `texture(...)` | `flixel_texture2D(...)` |

`uniform` variables keep their name and initial value. `hint_range` sets the minimum, maximum and step of the control. `source_color` shows a color picker. `uniform` variables without an initial value start at zero, as in Godot.

Limits of this translation:

- Only `canvas_item`. A `shader_type` of `spatial`, `particles`, `light` or `sky` shows a clear error.
- `vertex()` and `light()` are ignored: the canvas is a fixed quad. If the shader used `varying`, it stays at zero.
- `SCREEN_TEXTURE` is the loaded image, not the screen buffer.

<!-- ### Vertex shader `.vert`

OpenFL stage shaders use their own `.vert` (`openfl_Position`, `openfl_Matrix`, `openfl_TextureCoord`). To use it, drag the `.vert` file to the window. The app combines it with the active `.frag` and warns if it does not compile. The «Remove .vert» button goes back to the full-screen quad. -->

## Panel 2 · Image / sprite

![Panel 2: image and sprite](docs/capturas/03-panel-imagen.png)

**Load image…** Accepts `PNG`, `JPG`, `WebP`, `GIF` and `ASTC`. When you load an image, the canvas takes its size.

An **animated WebP** or an **animated GIF** opens with all its frames. The animation plays on the timeline and can be exported as animated WebP or as a PNG of the current frame. The FPS comes from the frame duration in the file.

The GIF is read with its own decoder, so it works in any browser. Animated WebP uses the browser decoder: Chrome 94+, Edge, Firefox 133+ or Safari 27.3+. If the browser does not have it, the first frame is shown and the panel warns about it.

**Split the animation?** Appears when you load a static image without XML or JSON. Cuts a spritesheet strip into equal parts:

- **Frames.** Number of divisions, from 2 to 240. The text next to it shows the size of each frame.
- **Split into frames.** Cuts the image. If the width is not divisible, it tries cutting in a column.
- **Back to the full image.** Undoes the split.

After splitting, the panel shows the animation frame by frame. It is exported with **animated WebP** or with **PNG**.

**Remove.** Deletes the image. The canvas becomes transparent.

**Load spritesheet (XML + PNG)…** Loads the XML together with its image. You can choose both files at once or separately.

**Load spritemap (JSON + PNG)…** Loads `Animation.json`, `spritemapN.json` and the Adobe Animate atlas image. It also accepts the whole folder.

With a spritesheet or a spritemap the canvas draws a single frame: the current crop from the XML or the frame built from the atlas. The animation and frame controls appear in the panel.

Shaders that read `bitmap` need an image. Shaders that do not use it can be exported alone.

## Panel 3 · Time and canvas

![Panel 3: Time and Canvas](docs/capturas/04-panel-tiempo.png)

- **Pause / Play.** Stops or resumes the clock. The space bar does the same.
- **t = 0.** Resets the time.
- **Speed.** From 0× to 3×. It does not change the parameter values: it changes the clock speed.
- **Time.** Position of the clock. The duration depends on the timeline or on the loaded animation.
- **Width / Height.** Output size, from 16 to 2048 px per side.
- **Use image size.** Copies the dimensions of the image or of the current frame.
- **512×512.** Goes back to a square canvas.
- **Shader Y axis.** `ShaderToy` uses y = 0 at the bottom; `Flixel` uses y = 0 at the top.

## Panel 4 · Parameters

![Panel 5: Parameters](docs/capturas/05-panel-parametros.png)

`(The ones in the image are only examples)`

Lists the `uniform` variables of the shader. Each row shows the name and the matching control: number, vector, checkbox or color.

- Editing a value updates the view at once.
- The keyframe button of each row sets the value at the current time. If there is already a key at that time, it updates it.
- `bool` and `int` parameters jump between keys; `float` and `vec` parameters are interpolated.

## Panel 5 · Output

![Panel 6: output](docs/capturas/06-panel-salida.png)

- **Background.** `Transparent`, `Solid color` or `Original image`.
- **Background color.** Used with `Solid color`.
- **Remove background from the image.** Makes the chosen color transparent, with a soft edge. Useful to remove the flat background of a sprite.

- **Alpha channel:**
1. `From shader` uses the alpha that the shader returns.
2. `From frame` crops with the alpha of the original image.
3. `From brightness` calculates the alpha from the color brightness.
- **Alpha intensity.** Multiplies the alpha before cropping.

If the shader does not write alpha or returns alpha 1 over the whole frame, the panel shows a warning.

## Panel 6 · Export

![Panel 7: export](docs/capturas/07-panel-exportar.png)

- **Export PNG.** Saves the current frame with the canvas size.
- **FPS.** From 1 to 60.
- **Frames.** Number of WebP frames, from 1 to 6000.
- **Export animated WebP.** Builds the file frame by frame, with a fixed quality of 90.
- **Export all animations (ZIP).** Appears only with a spritesheet (XML) or a spritemap (JSON) loaded. Builds one animated WebP per animation in the sheet and packs them into a ZIP.

The summary shows frames, duration, FPS, milliseconds per frame and output size. With a static shader (no `iTime`) the animated export is disabled.

## Timeline

![Timeline](docs/capturas/08-timeline.png)

- The top ruler marks frames and seconds.
- Each row matches an animated parameter. The name appears on the left with a `×` button to remove the animation.
- Dragging the cursor moves the time. Dragging a key moves it in time.
- `Del` deletes the selected key. «Delete key» does the same from the header.
- **Zoom.** Changes the pixels per frame, from 3 to 40. «Fit» frames the whole timeline.

## Canvas view

![Canvas view](docs/capturas/09-vista.png)

- **Mouse wheel.** Zooms in and out around the cursor.
- **Drag.** Moves the image.
- **Percentage.** Button to go back to real 100 %: one image pixel per screen pixel. The zoom goes from 10 % to 2400 %.
- **Fit.** Fits the image into the available space.
- **Theme button.** Switches between dark and light theme.
- **Double click on the view.** Opens the image dialog.

The view shows the same pixels that are exported, including the alpha channel. From 100 % up it does not interpolate: you see the real pixels.

## Supported formats

<!-- | Vertex shader | `.vert` | OpenFL stage; it is dragged | -->

| Input | Extensions | Notes |
| --- | --- | --- |
| Fragment shader | `.frag`, `.glsl` | Flixel/OpenFL preamble resolved |
| Godot shader | `.gdshader` | `canvas_item`; translated to Flixel GLSL |
| Image | `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif` | Any size that fits in memory |
| Texture | `.astc` | ASTC LDR, decoded to RGBA |
| Spritesheet | `.xml` + image | FNF Sparrow format |
| Spritemap | `Animation.json` + `spritemapN.json` + image | Adobe Animate, Codename Engine, Psych with flxanimate |

The `.frag` is compiled after resolving what the engine injects in FNF: `#pragma header`, `openfl_TextureCoordv`, `openfl_TextureSize`, `flixel_texture2D`, `iTime`, `bitmap` and the `SHADERDATA` variables. Shaders written for desktop OpenGL are adapted to GLSL ES: `int` to `float` conversions, loops with a non-constant bound, initialization of globals and uniforms with a default value.

`.astc` images are decoded with the same decoder used by the FNF ports. Sharpness depends on the file: 10×10 blocks store less detail than a PNG.

On iPhone and iPad the system file picker does not know the `.astc` extension and discards it. That is why the file inputs include `application/octet-stream` in `accept` (see `index.html`): without it, the `.astc` appears grayed out and cannot be chosen.

## Known limits

- The studio does not read `#include` or `#import`: those lines are ignored and the status says so.
- Shaders that depend on the ShaderToy mouse use the center of the canvas, so the result matches the archived one.
- Decoding large `.astc` files blocks the interface for one or two seconds.
- Everything is processed in memory. Long animations use RAM until the export ends.
- In `.gdshader`, `vertex()` and `light()` do not run. Effects that move the geometry are not visible.
- Presets and theme are saved in the browser, not in the project.

## Project structure

```
ShaderStudio/
├── index.html               Interface
├── styles.css               Styles
├── js/
│   ├── core.js              State, helpers, clock and canvas
│   ├── presets.js           Example shaders
│   ├── shaders.js           OpenFL vertex and .frag/.vert loading
│   ├── fragParser.js        .frag to GLSL ES
│   ├── gl.js                WebGL: program, textures and render
│   ├── highlight.js         Code highlighting
│   ├── godotParser.js       Godot .gdshader
│   ├── shaderApply.js       Apply shader and parameters
│   ├── images.js            Images, animated WebP/GIF, split
│   ├── sheet.js             Spritesheet XML and spritemap JSON
│   ├── presetsStore.js      Saved presets
│   ├── exportManager.js     PNG, animated WebP and ZIP
│   ├── timelineManager.js   Timeline and keys
│   ├── view.js              Zoom, theme and draw loop
│   ├── i18n.js              Translations and language selector
│   └── main.js              Events, startup and public API
├── locales/
│   ├── es.json              Spanish texts
│   ├── en.json              English texts
│   ├── pt-BR.json           Brazilian Portuguese texts
│   └── bundle.js            Copy for file:// (generated)
├── tools/
│   └── build-locales.js     Builds locales/bundle.js from the JSON files
├── spritemap.js             Adobe Animate atlas
├── font.ttf                 Typeface
├── windowIcon.png           Icon
├── README.md                Guide in Spanish
├── README.en.md             Guide in English
├── README.pt-BR.md          Guide in Portuguese
└── lib/
    ├── astc.js              .astc reader
    ├── astc-wasm.js         ASTC decoder WebAssembly glue
    ├── astc-wasm-binary.js  ASTC binary in base64
    ├── webp-wasm.js         libwebp WebAssembly glue
    └── webp-wasm-binary.js  libwebp binary in base64
```

## Credits

- ASTC decoder: `texture2ddecoder-wasm` package.
- WebP encoder: libwebp compiled to WebAssembly.
- Spritemap reading: flxanimate and FrameForge rules (MIT).
- Friday Night Funkin' belongs to The Funkin' Crew.
