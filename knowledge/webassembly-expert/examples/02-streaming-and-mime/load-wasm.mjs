// The loader pattern: stream when the server is right, fall back when it is not.
// Exported as source text so the test can inject it into a real browser page.
export function loadWasm(url, imports = {}) {
  return WebAssembly.instantiateStreaming(fetch(url), imports)
    .then((r) => ({ ...r, usedFallback: false }))
    .catch(async (err) => {
      if (!(err instanceof TypeError)) throw err;           // CompileError/LinkError are real bugs
      console.warn('wasm streaming failed, falling back:', err.message);
      const bytes = await (await fetch(url)).arrayBuffer();
      const r = await WebAssembly.instantiate(bytes, imports);
      return { ...r, usedFallback: true };
    });
}
export const loaderSource = loadWasm.toString();
