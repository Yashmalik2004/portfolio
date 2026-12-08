import * as THREE from "three";

/**
 * Photo-based head for the character.
 *
 * The head is lofted from silhouette and depth profiles measured on the reference photo
 * (`public/face.jpg`, a crop of imgs/Pro pic.jpg), with the facial relief (brow, eye sockets,
 * nose, cheekbones, lips, chin) added on top. The photo is then projected straight onto the
 * front of the mesh, so the face itself is the real one. The sides and back fade to colours
 * sampled from the photo (skin, beard, hair).
 *
 * Head space: eyes at y = 0.012, face looks towards −Z, metres.
 */

/** Photo pixels -> metres (inter-pupil distance 124 px ≈ 6.4 cm). */
export const PX = 0.00052;
/** Midpoint between the pupils in the original photo. */
const EYE_IX = 383, EYE_IY = 352;
/** Crop of the original photo saved as public/face.jpg. */
const CROP = { x: 150, y: 40, w: 466, h: 622 };

export const FACE_COLORS = {
  skin: new THREE.Color("#c9805f"),
  hair: new THREE.Color("#2a1d18"),
};

/** Head-space point -> photo UV (planar projection from the front). */
function photoUV(x: number, y: number, out: [number, number]) {
  const ix = EYE_IX - x / PX;
  const iy = EYE_IY - (y - 0.012) / PX;
  out[0] = (ix - CROP.x) / CROP.w;
  out[1] = 1 - (iy - CROP.y) / CROP.h;
  return out;
}

/** Photo row -> head-space y. */
const Y = (iy: number) => 0.012 - (iy - EYE_IY) * PX;

/** Smooth interpolation through (y, value) samples (y descending), Catmull-Rom. */
function profile(samples: [number, number][]) {
  const n = samples.length;
  return (y: number) => {
    if (y >= samples[0][0]) return samples[0][1];
    if (y <= samples[n - 1][0]) return samples[n - 1][1];
    let i = 0;
    while (y < samples[i + 1][0]) i++;
    const [y1, v1] = samples[i], [y2, v2] = samples[i + 1];
    const v0 = samples[Math.max(0, i - 1)][1], v3 = samples[Math.min(n - 1, i + 2)][1];
    const t = (y1 - y) / (y1 - y2);
    const a = (v2 - v0) / 2, b = (v3 - v1) / 2;
    return (2 * v1 - 2 * v2 + a + b) * t ** 3 + (-3 * v1 + 3 * v2 - 2 * a - b) * t ** 2 + a * t + v1;
  };
}

const TOP = Y(140), BOTTOM = Y(598);

/** Half-width of the head (skin and beard, ears excluded), measured on the photo. */
const halfWidth = profile([
  [TOP, 0], [Y(150), 0.03], [Y(165), 0.045], [Y(190), 0.058], [Y(220), 0.066], [Y(300), 0.0675],
  [Y(352), 0.0705], [Y(420), 0.0705], [Y(470), 0.068], [Y(520), 0.0595], [Y(555), 0.05],
  [Y(580), 0.036], [Y(592), 0.02], [BOTTOM, 0],
]);
/** Distance from the ear plane to the front of the face. */
const frontDepth = profile([
  [TOP, 0], [Y(150), 0.04], [Y(175), 0.062], [Y(215), 0.078], [Y(280), 0.088], [Y(352), 0.088],
  [Y(420), 0.088], [Y(480), 0.088], [Y(540), 0.085], [Y(575), 0.076], [Y(592), 0.058], [BOTTOM, 0.02],
]);
/** Distance from the ear plane to the back of the head (the nape tucks in towards the neck). */
const backDepth = profile([
  [TOP, 0], [Y(150), 0.045], [Y(190), 0.08], [Y(260), 0.098], [Y(352), 0.092], [Y(420), 0.07],
  [Y(480), 0.05], [Y(540), 0.04], [BOTTOM, 0.025],
]);

const g2 = (dx: number, dy: number, sx: number, sy: number) => Math.exp(-(dx * dx) / (sx * sx) - (dy * dy) / (sy * sy));
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Nose height along the midline (y -> protrusion). */
const noseH = profile([
  [Y(320), 0], [Y(345), 0.004], [Y(372), 0.008], [Y(400), 0.014], [Y(422), 0.02], [Y(432), 0.019],
  [Y(438), 0.009], [Y(443), 0],
]);
const noseW = profile([[Y(330), 0.0065], [Y(400), 0.008], [Y(428), 0.0115], [Y(440), 0.012]]);

/** Facial relief: displacement towards the camera (+) at a point on the front of the face. */
function relief(x: number, y: number) {
  const ax = Math.abs(x);
  let d = 0;
  // nose: ridge, tip and wings
  d += noseH(y) * Math.exp(-(x * x) / (noseW(y) ** 2));
  d += 0.0075 * g2(ax - 0.0135, y - Y(430), 0.0065, 0.0055);
  // eye sockets, brow ridge, upper cheekbones
  d -= 0.0085 * g2(ax - 0.032, y - Y(352), 0.017, 0.011);
  d += 0.004 * g2(ax - 0.03, y - Y(318), 0.024, 0.006);
  d += 0.004 * g2(ax - 0.046, y - Y(395), 0.016, 0.014);
  d -= 0.004 * g2(ax - 0.062, y - Y(300), 0.012, 0.025); // temples
  // mouth: lips forward, a crease between them, a hollow under the lower lip
  d += 0.0055 * g2(x, y - Y(474), 0.024, 0.009);
  d -= 0.0014 * g2(x, y - Y(474), 0.022, 0.0016);
  d -= 0.0025 * g2(x, y - Y(505), 0.016, 0.006);
  // chin (under the beard)
  d += 0.005 * g2(x, y - Y(555), 0.026, 0.016);
  return d;
}

/** Reads colours from the photo (in the original photo's pixel coordinates). */
export type Sampler = (ix: number, iy: number, out: THREE.Color) => THREE.Color;

export function photoSampler(img: CanvasImageSource & { width: number; height: number }): Sampler {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  return (ix, iy, out) => {
    // 5x5 box average around the point, clamped to the crop
    let r = 0, g = 0, b = 0, n = 0;
    const cx = Math.round(ix - CROP.x), cy = Math.round(iy - CROP.y);
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const x = Math.min(c.width - 1, Math.max(0, cx + dx * 2)), y = Math.min(c.height - 1, Math.max(0, cy + dy * 2));
        const k = (y * c.width + x) * 4;
        r += d[k]; g += d[k + 1]; b += d[k + 2]; n++;
      }
    return out.setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
  };
}

const edgeCol = new THREE.Color();
/**
 * Colour for surfaces the photo can't see: continue the photo's own edge colour at the same
 * height (hair at the temples, skin by the ears, beard along the jaw); skin at the nape.
 */
function fallback(x: number, y: number, z: number, sample: Sampler, col: THREE.Color) {
  const w = halfWidth(Math.min(Y(225), Math.max(Y(585), y))) * 0.95;
  sample(EYE_IX - Math.sign(x || 1) * w / PX, EYE_IY - (y - 0.012) / PX, edgeCol);
  // Skin at the edge is lit unevenly in the photo (one cheek is much brighter): even it out
  // towards the average skin tone; dark hair and beard colours are kept as they are.
  const l = edgeCol.r * 0.3 + edgeCol.g * 0.59 + edgeCol.b * 0.11;
  col.copy(edgeCol).lerp(FACE_COLORS.skin, smooth(0.04, 0.12, l) * 0.7);
  col.lerp(FACE_COLORS.skin, smooth(0.015, 0.05, z));
  return col;
}

type Kind = "face" | "hair";
const px = new THREE.Color();

function attach(g: THREE.BufferGeometry, sample: Sampler, kind: Kind = "face") {
  const p = g.attributes.position as THREE.BufferAttribute;
  g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2), fb = new Float32Array(p.count * 3), pw = new Float32Array(p.count);
  const t: [number, number] = [0, 0], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nz = n.getZ(i);
    // sample slightly inside the silhouette so the edges never pick up the background
    photoUV(kind === "face" ? x * 0.97 : x, y, t);
    uv[i * 2] = t[0]; uv[i * 2 + 1] = t[1];
    if (kind === "face") {
      fallback(x, y, z, sample, c);
      pw[i] = smooth(0.12, 0.5, -nz);
    } else {
      c.copy(FACE_COLORS.hair);
      // Hair takes the photo on its front, but only where the photo shows hair: the bright
      // backdrop around the silhouette (and the forehead below the hairline) keep the hair colour.
      sample(EYE_IX - x / PX, EYE_IY - (y - 0.012) / PX, px);
      const lum = px.r * 0.3 + px.g * 0.59 + px.b * 0.11;
      pw[i] = smooth(0.1, 0.55, -nz) * smooth(0.2, 0.09, lum);
    }
    fb[i * 3] = c.r; fb[i * 3 + 1] = c.g; fb[i * 3 + 2] = c.b;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("fallback", new THREE.BufferAttribute(fb, 3));
  g.setAttribute("pw", new THREE.BufferAttribute(pw, 1));
  if (!g.attributes.cut) g.setAttribute("cut", new THREE.BufferAttribute(new Float32Array(p.count).fill(1), 1));
  return g;
}

/** Projects a geometry built in another space into head space, then attaches the photo. */
export function projectHair(g: THREE.BufferGeometry, toHead: THREE.Matrix4, sample: Sampler) {
  const h = g.clone();
  h.applyMatrix4(toHead);
  return attach(h, sample, "hair");
}

const EAR_Z = 0.004, N = 2.3;

/** Point on the cross-section at height y, loft angle a (0 = straight ahead), without relief. */
function loft(y: number, a: number, out: THREE.Vector3) {
  const W = halfWidth(y), F = frontDepth(y), B = backDepth(y);
  const s = Math.sin(a), co = Math.cos(a);
  return out.set(
    W * Math.sign(s) * Math.pow(Math.abs(s), 2 / N),
    y,
    EAR_Z - (co > 0 ? F : B) * Math.sign(co) * Math.pow(Math.abs(co), 2 / N)
  );
}

/**
 * The skull surface (the same one the face is lofted on) in the direction of a unit vector:
 * its height picks the cross-section, its heading the point around it. The hair grows from here.
 */
export function skullPoint(vx: number, vy: number, vz: number, out: THREE.Vector3) {
  const y = Math.min(TOP, Math.max(BOTTOM, 0.006 + 0.116 * vy));
  return loft(y, Math.atan2(vx, -vz), out);
}

/** Lofted head: superellipse cross-sections through the measured profiles, plus relief. */
export function headGeometry(sample: Sampler) {
  const rows = 150, cols = 128;
  const pos: number[] = [], idx: number[] = [];
  const pt = new THREE.Vector3();
  for (let r = 0; r <= rows; r++) {
    // denser rows around the face, sparser at the crown
    const v = r / rows;
    const y = TOP + (BOTTOM - TOP) * (0.5 - 0.5 * Math.cos(Math.PI * v));
    const W = halfWidth(y);
    for (let c = 0; c <= cols; c++) {
      // start at the back so the grid's wrap-around seam is hidden under the hair, not down the face
      const a = Math.PI + (c / cols) * Math.PI * 2; // π (mod 2π) = straight ahead (−Z)
      const co = Math.cos(a);
      loft(y, a, pt);
      if (co > 0 && W > 0) pt.z -= relief(pt.x, y) * smooth(0.25, 0.75, co);
      pos.push(pt.x, y, pt.z);
    }
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + cols + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1); // counter-clockwise from outside
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return attach(g, sample);
}

/** Ear: a flattened, slightly cupped ellipsoid, flared out from the side of the head. */
export function earGeometry(side: 1 | -1, sample: Sampler) {
  const g = new THREE.SphereGeometry(1, 20, 16);
  const p = g.attributes.position as THREE.BufferAttribute;
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(side * 0.074, Y(395), 0.012),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, side * 0.42, side * 0.05)),
    new THREE.Vector3(0.0055, 0.028, 0.015)
  );
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // cup the outer face, thicken the rim
    if (v.x * side > 0) v.x *= 0.4 + 0.8 * (v.y * v.y + v.z * v.z);
    v.x += side * 0.9; // hinge on the inner edge
    v.applyMatrix4(m);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return attach(g, sample);
}

/**
 * Material that blends the projected photo with the per-vertex fallback colour, plus a little
 * self-illumination so the face stays readable in the dark studio lighting.
 */
export function faceMaterial(map: THREE.Texture) {
  // `color` scales the photo down to an albedo: the photo already carries its studio lighting.
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.62, color: new THREE.Color(0.56, 0.56, 0.56) });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 fallback;\nattribute float pw;\nattribute float cut;\nvarying vec3 vFallback;\nvarying float vPw;\nvarying float vCut;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFallback = fallback;\nvPw = pw;\nvCut = cut;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFallback;\nvarying float vPw;\nvarying float vCut;")
      .replace(
        "#include <map_fragment>",
        "if ( vCut < 0.0 ) discard;\nvec4 photo = texture2D( map, vMapUv );\ndiffuseColor.rgb *= mix( vFallback, photo.rgb, vPw );"
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.06;");
  };
  return m;
}
