/* Lector de texturas .astc (ASTC LDR, el formato de los ports móviles de FNF).
 * Usa el WebAssembly de lib/astc-wasm.js con el binario de lib/astc-wasm-binary.js:
 * no hace red, así que también funciona abriendo index.html desde file://.
 * Expone window.ASTC.
 */
(function () {
  'use strict';

  /** Cabecera ASTC: 4 bytes de firma, 3 de bloque, 9 de tamaño (3 + 3 + 3). */
  function readHeader(bytes) {
    if (!bytes || bytes.length < 16) {
      throw new Error('el archivo es demasiado corto para ser .astc');
    }
    if (bytes[0] !== 0x13 || bytes[1] !== 0xab || bytes[2] !== 0xa1 || bytes[3] !== 0x5c) {
      throw new Error('no tiene la firma ASTC (¿es un .astc de verdad?)');
    }
    const width = bytes[7] | (bytes[8] << 8) | (bytes[9] << 16);
    const height = bytes[10] | (bytes[11] << 8) | (bytes[12] << 16);
    const blockW = bytes[4];
    const blockH = bytes[5];
    if (!width || !height) throw new Error('la cabecera no trae un tamaño válido');
    if (!blockW || !blockH) throw new Error('la cabecera no trae un bloque válido');
    const blocks = Math.ceil(width / blockW) * Math.ceil(height / blockH);
    if (bytes.length < 16 + blocks * 16) {
      throw new Error('el archivo está incompleto (' + bytes.length + ' de ' + (16 + blocks * 16) + ' bytes)');
    }
    return { width: width, height: height, blockW: blockW, blockH: blockH };
  }

  /* ---- WebAssembly: una sola instancia, creada la primera vez que hace falta ---- */

  let modulePromise = null;

  function wasmBytes() {
    const b64 = window.__ASTC_WASM_BASE64;
    if (!b64) throw new Error('falta lib/astc-wasm-binary.js');
    const raw = atob(b64);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function getModule() {
    if (!modulePromise) {
      if (!window.__ASTCWasmFactory) {
        return Promise.reject(new Error('falta lib/astc-wasm.js'));
      }
      try {
        modulePromise = window.__ASTCWasmFactory({ wasmBinary: wasmBytes() }).catch((err) => {
          modulePromise = null;
          throw err;
        });
      } catch (err) {
        modulePromise = null;
        return Promise.reject(err);
      }
    }
    return modulePromise;
  }

  /** Decodifica un buffer .astc completo y devuelve RGBA (arriba a abajo). */
  async function decode(buffer) {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const head = readHeader(bytes);
    const mod = await getModule();
    if (typeof mod.decode_astc !== 'function') throw new Error('el decodificador no se inicializó');

    let bgra;
    try {
      bgra = mod.decode_astc(bytes.subarray(16), head.width, head.height, head.blockW, head.blockH);
    } catch (err) {
      throw new Error('el bloque ASTC no se pudo decodificar (' + ((err && err.message) || err) + ')');
    }
    const need = head.width * head.height * 4;
    if (!bgra || bgra.length !== need) {
      throw new Error('salió un tamaño raro al decodificar (' + (bgra ? bgra.length : 0) + ' de ' + need + ' bytes)');
    }

    // El decodificador entrega BGRA: se cambia a RGBA en el mismo buffer.
    const px = new Uint8ClampedArray(need);
    for (let i = 0; i < need; i += 4) {
      px[i] = bgra[i + 2];
      px[i + 1] = bgra[i + 1];
      px[i + 2] = bgra[i];
      px[i + 3] = bgra[i + 3];
    }
    return { width: head.width, height: head.height, data: px };
  }

  /** Convierte el .astc en un canvas, que la app trata igual que una imagen. */
  async function canvasFromBuffer(buffer) {
    const img = await decode(buffer);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
    return canvas;
  }

  function readBlob(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result));
      reader.onerror = () => reject(new Error('no se pudo leer el archivo'));
      reader.readAsArrayBuffer(blob);
    });
  }

  function canvasFromBlob(blob) {
    return readBlob(blob).then(canvasFromBuffer);
  }

  function isAstcFile(file) {
    return !!file && (/\.astc$/i.test(file.name || '') || file.type === 'application/x-astc');
  }

  window.ASTC = {
    readHeader: readHeader,
    decode: decode,
    canvasFromBuffer: canvasFromBuffer,
    canvasFromBlob: canvasFromBlob,
    isAstcFile: isAstcFile
  };
})();
