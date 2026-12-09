/**
 * Bruit de simplexe 3D en JavaScript (d'après Stefan Gustavson, domaine public).
 * Utilisé par la croissance du mycélium pour faire « errer » les filaments de façon organique :
 * deux points proches reçoivent des valeurs proches, d'où des courbes douces et jamais répétitives.
 */
const GRAD = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];

const PERM = new Uint8Array(512);
{
  // Permutation fixe (même univers pour tout le monde)
  let s = 1337;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}

const F3 = 1 / 3;
const G3 = 1 / 6;

export const simplex3 = (x: number, y: number, z: number) => {
  const s = (x + y + z) * F3;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const k = Math.floor(z + s);
  const t = (i + j + k) * G3;
  const x0 = x - (i - t);
  const y0 = y - (j - t);
  const z0 = z - (k - t);
  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 1, 0];
    else if (x0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 0, 1];
    else [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 1, 0, 1];
  } else {
    if (y0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 0, 1, 1];
    else if (x0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 0, 1, 1];
    else [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 1, 1, 0];
  }
  const corners = [
    [x0, y0, z0, 0, 0, 0],
    [x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, i1, j1, k1],
    [x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, i2, j2, k2],
    [x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, 1, 1, 1],
  ];
  const ii = i & 255;
  const jj = j & 255;
  const kk = k & 255;
  let n = 0;
  for (const [cx, cy, cz, di, dj, dk] of corners) {
    let tt = 0.6 - cx * cx - cy * cy - cz * cz;
    if (tt < 0) continue;
    const g = GRAD[PERM[ii + di + PERM[jj + dj + PERM[kk + dk]]] % 12];
    tt *= tt;
    n += tt * tt * (g[0] * cx + g[1] * cy + g[2] * cz);
  }
  return 32 * n;
};

/** Champ de directions sans « puits » (curl noise approché) : les filaments s'enroulent sans s'agglutiner. */
export const curl3 = (x: number, y: number, z: number, out: number[]) => {
  const e = 0.1;
  const n = (a: number, b: number, c: number, o: number) => simplex3(a + o, b + o * 1.7, c - o * 0.6);
  const dy1 = n(x, y + e, z, 0) - n(x, y - e, z, 0);
  const dz1 = n(x, y, z + e, 0) - n(x, y, z - e, 0);
  const dx2 = n(x + e, y, z, 31) - n(x - e, y, z, 31);
  const dz2 = n(x, y, z + e, 31) - n(x, y, z - e, 31);
  const dx3 = n(x + e, y, z, 67) - n(x - e, y, z, 67);
  const dy3 = n(x, y + e, z, 67) - n(x, y - e, z, 67);
  out[0] = dy3 - dz2;
  out[1] = dz1 - dx3;
  out[2] = dx2 - dy1;
  return out;
};
