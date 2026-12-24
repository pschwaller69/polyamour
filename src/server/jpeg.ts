import 'server-only';

const ICC = Buffer.from('ICC_PROFILE\0', 'latin1');
const EXIF = Buffer.from('Exif\0\0', 'latin1');

/** Orientation (1 à 8) lue dans un bloc EXIF, 1 par défaut. */
function readOrientation(seg: Buffer): number {
  try {
    const t = seg.subarray(6);
    const le = t.toString('latin1', 0, 2) === 'II';
    const u16 = (o: number) => (le ? t.readUInt16LE(o) : t.readUInt16BE(o));
    const ifd = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
    for (let i = 0, n = u16(ifd); i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === 0x0112) {
        const v = u16(e + 8);
        return v >= 1 && v <= 8 ? v : 1;
      }
    }
  } catch {
    // Bloc illisible : il est supprimé de toute façon.
  }
  return 1;
}

/** Bloc EXIF minimal ne contenant que l'orientation, pour que la photo reste affichée dans le bon sens. */
function orientationSegment(o: number): Buffer {
  const tiff = Buffer.from([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
  const body = Buffer.concat([EXIF, tiff]);
  return Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]), body]);
}

/**
 * Retire toutes les métadonnées d'un JPEG (EXIF dont la position GPS, XMP, IPTC, commentaires, miniatures, images annexes)
 * sans toucher aux pixels. Sont conservés : l'orientation, le profil couleur ICC et les blocs nécessaires au décodage.
 * Renvoie null si le fichier n'est pas un JPEG correctement formé.
 */
export function stripJpeg(b: Buffer): Buffer | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const parts: Buffer[] = [];
  let orientation = 1;
  let scans = 0;
  let i = 2;
  while (i < b.length) {
    if (b[i] !== 0xff) return null;
    while (b[i + 1] === 0xff) i++; // octets de remplissage
    const m = b[i + 1];
    if (m === undefined || m === 0x00 || m === 0xd8) return null;
    if (m === 0xd9) {
      // Fin de l'image : tout ce qui suit (images annexes, données ajoutées) est abandonné.
      if (!scans) return null;
      const head: Buffer[] = [Buffer.from([0xff, 0xd8])];
      if (orientation > 1) head.push(orientationSegment(orientation));
      return Buffer.concat([...head, ...parts, Buffer.from([0xff, 0xd9])]);
    }
    if ((m >= 0xd0 && m <= 0xd7) || m === 0x01) {
      i += 2;
      continue;
    }
    if (i + 4 > b.length) return null;
    const end = i + 2 + b.readUInt16BE(i + 2);
    if (end < i + 4 || end > b.length) return null;
    const body = b.subarray(i + 4, end);
    const isApp = m >= 0xe0 && m <= 0xef;
    if (m === 0xe1 && body.subarray(0, 6).equals(EXIF)) orientation = readOrientation(body);
    const keep =
      m === 0xe0 ? body.toString('latin1', 0, 5) === 'JFIF\0' : m === 0xe2 ? body.subarray(0, ICC.length).equals(ICC) : m === 0xee ? body.toString('latin1', 0, 5) === 'Adobe' : !isApp && m !== 0xfe;
    if (keep) parts.push(b.subarray(i, end));
    i = end;
    if (m === 0xda) {
      // Données compressées : jusqu'au prochain vrai marqueur (hors FF00 et marqueurs de reprise).
      const start = i;
      while (i < b.length && !(b[i] === 0xff && b[i + 1] !== 0x00 && b[i + 1] !== 0xff && !(b[i + 1] >= 0xd0 && b[i + 1] <= 0xd7))) i++;
      parts.push(b.subarray(start, i));
      scans++;
    }
  }
  return null;
}
