/** Huella liviana del navegador (cliente). El servidor la combina con IP y User-Agent. */
export function browserFingerprint(): string {
  const n = navigator as Navigator & { deviceMemory?: number };
  let canvas = "";
  try {
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 40;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.font = "16px Arial";
      ctx.fillStyle = "#f5b90b";
      ctx.fillRect(10, 5, 80, 20);
      ctx.fillStyle = "#123";
      ctx.fillText("SuperEncuesta ñ 🗳️", 4, 22);
      canvas = c.toDataURL();
    }
  } catch {
    // algunos navegadores bloquean canvas: seguimos con el resto de las señales
  }
  return hash(
    [
      n.userAgent,
      n.language,
      n.platform,
      n.hardwareConcurrency,
      n.deviceMemory,
      n.maxTouchPoints,
      screen.width,
      screen.height,
      screen.colorDepth,
      devicePixelRatio,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      canvas,
    ].join("|"),
  );
}

/** cyrb53: hash no criptográfico; el servidor aplica HMAC-SHA256 encima. */
function hash(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
