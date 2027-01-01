/* Citește fișierul XML al facturii, direct sau din arhiva ZIP descărcată din SPV. Totul rămâne în browser. */
export const MAX_BYTES = 2 * 1024 * 1024;

async function inflate(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES * 5) {
      await reader.cancel();
      throw new Error("Fișierul din arhivă este prea mare.");
    }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

/** Primul fișier .xml din arhivă care nu este semnătura. */
export async function xmlFromZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("Arhiva ZIP este deteriorată.");
  let pos = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    const nameLength = view.getUint16(pos + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    if (/\.xml$/i.test(name) && !/semnatura/i.test(name)) {
      const start = view.getUint32(pos + 42, true);
      const from = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
      const data = bytes.subarray(from, from + view.getUint32(pos + 20, true));
      const method = view.getUint16(pos + 10, true);
      if (method === 0) return data;
      if (method === 8) return inflate(data);
      throw new Error("Arhiva folosește o compresie pe care nu o putem citi. Dezarhiveaz-o și alege fișierul XML.");
    }
    pos += 46 + nameLength + view.getUint16(pos + 30, true) + view.getUint16(pos + 32, true);
  }
  throw new Error("Arhiva nu conține fișierul XML al facturii.");
}

const toTree = (el) => ({
  name: el.localName,
  text: el.children.length ? "" : el.textContent,
  attrs: Object.fromEntries([...el.attributes].map((a) => [a.name, a.value])),
  children: [...el.children].map(toTree)
});

export async function readInvoice(buffer) {
  let bytes = new Uint8Array(buffer);
  if (bytes.length > MAX_BYTES) throw new Error("Fișierul are peste 2 MB. Alege o factură mai mică.");
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      bytes = await xmlFromZip(bytes);
    } catch (error) {
      throw error instanceof RangeError || error instanceof TypeError ? new Error("Arhiva ZIP este deteriorată.") : error;
    }
  }
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(bytes), "text/xml");
  if (doc.querySelector("parsererror")) throw new Error("Fișierul nu este un XML valid. Alege fișierul XML sau arhiva ZIP din SPV, nu PDF-ul.");
  return toTree(doc.documentElement);
}
