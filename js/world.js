import * as T from "three";
import { mergeGeometries } from "../vendor/BufferGeometryUtils.js";
import { props, model, palette } from "./assets.js";
const step = 32,
  extent = 113,
  key = (x, z) => Math.floor(x / step) + "," + Math.floor(z / step);
const box = new T.BoxGeometry(1, 1, 1),
  pole = new T.CylinderGeometry(0.5, 0.5, 1, 8),
  sphere = new T.SphereGeometry(0.5, 8, 5);
const regular = new T.MeshLambertMaterial({ vertexColors: true }),
  luminous = new T.MeshBasicMaterial({ vertexColors: true });
const transform = new T.Object3D(),
  v = new T.Vector3(),
  white = new T.Color("white");
const colors = new Map();
function color(s) {
  if (!colors.has(s)) colors.set(s, new T.Color(s));
  return colors.get(s);
}
const lightTexture = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const ctx = c.getContext("2d"),
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, "rgba(255,255,255,.94)");
  g.addColorStop(0.13, "rgba(255,255,255,.52)");
  g.addColorStop(0.44, "rgba(255,255,255,.16)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(c);
})();
const glows = new Map();
function glowMat(tint, sprite) {
  const k = tint + sprite;
  if (!glows.has(k)) {
    const conf = {
      map: lightTexture,
      color: tint,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: sprite ? 0.69 : 0.66,
    };
    glows.set(
      k,
      sprite ? new T.SpriteMaterial(conf) : new T.MeshBasicMaterial(conf),
    );
  }
  return glows.get(k);
}
const lightPlane = new T.PlaneGeometry(1, 1);
const rand = (() => {
  let a = 3409;
  return () => (a = (Math.imul(1664525, a) + 1013904223) >>> 0) / 4294967296;
})();
function tintGeom(geo, col, mat) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const att of Object.keys(g.attributes))
    if (!["position", "normal", "color"].includes(att)) g.deleteAttribute(att);
  g.applyMatrix4(mat);
  const count = g.attributes.position.count,
    c = g.attributes.color;
  if (!c) {
    const ar = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) col.toArray(ar, i * 3);
    g.setAttribute("color", new T.BufferAttribute(ar, 3));
  }
  return g;
}
export const crates = [
  {
    id: "shelter",
    name: "Armário do abrigo",
    x: 6,
    z: 36,
    loot: [
      ["pistol", 1],
      ["ammo", 24],
    ],
  },
  {
    id: "market",
    name: "Caixa do mercado",
    x: -18,
    z: -24,
    loot: [
      ["fuse", 1],
      ["ammo", 16],
      ["food", 2],
    ],
  },
  {
    id: "garden",
    name: "Bolsa de campo",
    x: 57,
    z: 53,
    loot: [
      ["serum", 1],
      ["med", 2],
    ],
  },
  {
    id: "police",
    name: "Arsenal da guarda",
    x: -44,
    z: -54,
    loot: [
      ["rifle", 1],
      ["ammo", 30],
    ],
  },
  {
    id: "dock",
    name: "Caixa da doca",
    x: 72,
    z: -40,
    loot: [
      ["ammo", 18],
      ["food", 2],
    ],
  },
  {
    id: "house",
    name: "Provisões da vila",
    x: -53,
    z: 51,
    loot: [
      ["med", 2],
      ["food", 3],
    ],
  },
];
export const npcs = [
  {
    id: "lia",
    name: "Lia Nunes",
    role: "Médica do abrigo",
    model: "Doctor_Female_Young",
    x: 3.5,
    z: 37,
  },
  {
    id: "bento",
    name: "Bento Reis",
    role: "Mecânico da estação",
    model: "Worker_Male",
    x: 17,
    z: 24,
  },
  {
    id: "iris",
    name: "Íris Vale",
    role: "Guarda do parque",
    model: "BlueSoldier_Male",
    x: 52,
    z: 34,
  },
];
export function ground(x, z) {
  if (x > 76 && x < 88 && Math.abs(z - 30) > 5) return -0.6;
  if (x <= 52 || x >= 74 || z <= 39 || z >= 82) return 0;
  return (
    1.6 *
    Math.sin((Math.PI * (x - 52)) / 22) ** 2 *
    Math.sin((Math.PI * (z - 39)) / 43) ** 2
  );
}
export class World {
  constructor(scene) {
    this.scene = scene;
    this.sectors = new Map();
    this.solids = new Map();
    this.active = new Set();
    this.doors = [];
    this.doorsById = {};
    this.crateObjects = new Map();
    this.clearKey = "";
    this.dynamic = [];
    this.build();
  }
  sector(x, z) {
    const k = key(x, z);
    if (!this.sectors.has(k))
      this.sectors.set(k, {
        x: Math.floor(x / step) * step + step / 2,
        z: Math.floor(z / step) * step + step / 2,
        batches: new Map(),
        loose: [],
        root: null,
      });
    return this.sectors.get(k);
  }
  piece(geo, x, y, z, sx, sy, sz, shade, ry = 0, glow = false, rz = 0) {
    const sec = this.sector(x, z),
      batchKey = (glow ? "g" : "m") + geo.uuid;
    if (!sec.batches.has(batchKey))
      sec.batches.set(batchKey, { geo, glow, instances: [] });
    transform.position.set(x, y, z);
    transform.rotation.set(0, ry, rz, "YXZ");
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    sec.batches
      .get(batchKey)
      .instances.push([transform.matrix.clone(), color(shade)]);
  }
  block(x, y, z, w, h, d, c, ry = 0, glow = false) {
    this.piece(box, x, y, z, w, h, d, c, ry, glow);
  }
  prop(id, x, z, h, rot = 0, y = 0, solid = 0) {
    const p = props.get(id),
      s = h / p.size.y;
    const base = y + Math.max(0, ground(x, z));
    this.piece(p.geo, x, base, z, s, s, s, "white", rot);
    if (solid) {
      const house = id.startsWith("unit-");
      this.solid(
        x,
        z,
        house ? p.size.x * s * 0.89 : solid,
        house ? p.size.z * s * 0.89 : solid,
        h,
        base,
      );
    }
  }
  solid(x, z, w, d, h = 3, y = 0, door = null) {
    const o = {
      left: x - w / 2,
      right: x + w / 2,
      near: z - d / 2,
      far: z + d / 2,
      y,
      h,
      door,
    };
    for (
      let a = Math.floor(o.left / step);
      a <= Math.floor(o.right / step);
      a++
    )
      for (
        let b = Math.floor(o.near / step);
        b <= Math.floor(o.far / step);
        b++
      ) {
        let k = a + "," + b;
        if (!this.solids.has(k)) this.solids.set(k, []);
        this.solids.get(k).push(o);
      }
  }
  wall(x, z, w, d, h, c) {
    this.block(x, h / 2, z, w, h, d, c);
    this.solid(x, z, w, d, h);
  }
  blocked(x, z, r = 0.33, y = 0) {
    if (Math.abs(x) > extent || Math.abs(z) > extent) return true;
    for (
      let a = Math.floor((x - r) / step);
      a <= Math.floor((x + r) / step);
      a++
    )
      for (
        let b = Math.floor((z - r) / step);
        b <= Math.floor((z + r) / step);
        b++
      ) {
        const obs = this.solids.get(a + "," + b);
        if (!obs) continue;
        for (const o of obs) {
          if (o.door?.open || y >= o.y + o.h || y + 1.65 < o.y) continue;
          if (
            x + r > o.left &&
            x - r < o.right &&
            z + r > o.near &&
            z - r < o.far
          )
            return true;
        }
      }
    return false;
  }
  support(x, z, y) {
    let floor = Math.max(0, ground(x, z));
    const arr = this.solids.get(key(x, z));
    if (arr)
      for (const o of arr) {
        let top = o.y + o.h;
        if (
          !o.door &&
          top <= y + 0.08 &&
          top > floor &&
          x > o.left - 0.12 &&
          x < o.right + 0.12 &&
          z > o.near - 0.12 &&
          z < o.far + 0.12
        )
          floor = top;
      }
    return floor;
  }
  move(pos, dx, dz, r = 0.33, y = 0, boat = false) {
    const allowed = (x, z) =>
      boat ? x > 76.8 && x < 87.2 && Math.abs(z) < 107 : ground(x, z) > -0.1;
    if (!this.blocked(pos.x + dx, pos.z, r, y) && allowed(pos.x + dx, pos.z))
      pos.x += dx;
    if (!this.blocked(pos.x, pos.z + dz, r, y) && allowed(pos.x, pos.z + dz))
      pos.z += dz;
  }
  sight(x, z, tx, tz, y = 1.2) {
    const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.65);
    for (let i = 1; i < n; i++)
      if (this.blocked(x + ((tx - x) * i) / n, z + ((tz - z) * i) / n, 0.02, y))
        return false;
    return true;
  }
  label(x, y, z, text, w, fg = "#f3c5a5", bg = "#34313a", ry = 0) {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 768, 128);
    ctx.fillStyle = fg;
    ctx.fillRect(12, 13, 5, 102);
    ctx.font = "bold 71px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 393, 68, 708);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(
      new T.PlaneGeometry(w, w / 6),
      new T.MeshBasicMaterial({ map: tex }),
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    this.sector(x, z).loose.push(m);
  }
  lamp(x, z, side = 1) {
    this.piece(pole, x, 2.8, z, 0.14, 5.6, 0.14, "#485765");
    this.block(x + side * 0.7, 5.55, z, 1.5, 0.12, 0.15, "#65717d");
    this.block(x + side * 1.41, 5.48, z, 0.64, 0.13, 0.44, "#ffc393", 0, true);
    this.light(x + side * 1.4, 5.42, z, 2.4, "#ffc79a");
    this.pool(x + side * 1.8, z, 7, 9, "#c79a75");
    this.solid(x, z, 0.22, 0.22, 5.5);
  }
  light(x, y, z, size, tint) {
    let halo = new T.Sprite(glowMat(tint, true));
    halo.position.set(x, y, z);
    halo.scale.set(size, size, 1);
    this.sector(x, z).loose.push(halo);
  }
  pool(x, z, w, d, tint) {
    let m = new T.Mesh(lightPlane, glowMat(tint, false));
    m.position.set(x, 0.128, z);
    m.rotation.x = -Math.PI / 2;
    m.scale.set(w, d, 1);
    this.sector(x, z).loose.push(m);
  }
  wire(x1, y1, z1, x2, y2, z2, width, shade) {
    const delta = new T.Vector3(x2 - x1, y2 - y1, z2 - z1),
      mid = new T.Vector3(x1, y1, z1).addScaledVector(delta, 0.5);
    const sec = this.sector(mid.x, mid.z),
      k = "wire";
    if (!sec.batches.has(k))
      sec.batches.set(k, { geo: box, glow: false, instances: [] });
    transform.position.copy(mid);
    transform.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      delta.clone().normalize(),
    );
    transform.scale.set(width, delta.length(), width);
    transform.updateMatrix();
    sec.batches.get(k).instances.push([transform.matrix.clone(), color(shade)]);
  }
  streetLife() {
    // Utility crossarms and spans follow the curb through the commercial blocks.
    for (let z = -95; z < 90; z += 24) {
      const x = -6.7;
      this.piece(pole, x, 4.6, z, 0.25, 9.2, 0.25, "#775d58");
      this.solid(x, z, 0.28, 0.28, 9.2);
      this.block(x, 8.65, z, 2.1, 0.18, 0.21, "#a08779");
      this.block(x + 0.12, 7.2, z, 0.58, 0.8, 0.52, "#78838a");
      for (const j of [-0.79, 0, 0.79]) {
        this.piece(pole, x + j, 8.88, z, 0.19, 0.36, 0.19, "#9da9ab");
        if (z < 73) {
          this.wire(x + j, 9, z, x + j, 8.12, z + 12, 0.044, "#2b303c");
          this.wire(x + j, 8.12, z + 12, x + j, 9, z + 24, 0.044, "#2b303c");
        }
      }
      if (z === 1 || z === 25) {
        this.wire(x, 8.8, z, 11, 5.5, z + 2, 0.05, "#262f40");
      }
    }
    for (const [x, z, h] of [
      [-8, 34, 6.6],
      [11, 29, 5.8],
      [-12, 4, 6.9],
      [10, -3, 5.5],
      [26, 27, 6],
      [-28, -14, 4.9],
      [8, 52, 5.8],
      [-9, 67, 7.2],
      [34, -53, 6.2],
    ]) {
      this.prop("tree_default", x, z, h, rand() * 6, 0, 0.64);
      this.block(x, 0.075, z, 2.4, 0.11, 2.3, "#655e5e");
      this.prop("grass_large", x + 0.56, z + 0.12, 0.46);
    }
    for (const [x, z] of [
      [-7, 33],
      [10, 1],
      [8, -14],
      [-29, -15],
      [-6, 56],
      [39, -53],
    ]) {
      this.block(x, 0.46, z, 2, 0.18, 0.58, "#a87961");
      for (let i = -1; i <= 1; i += 2)
        this.block(x + i * 0.71, 0.22, z, 0.12, 0.45, 0.45, "#404c56");
      this.block(x, 0.87, z - 0.25, 2, 0.38, 0.12, "#98725d");
      this.solid(x, z, 2, 0.63, 1);
    }
    for (const [x, z] of [
      [-8, 23],
      [9, 27],
      [-6, -4],
      [-24, -17],
      [26, 22],
      [-36, -57],
    ]) {
      this.piece(pole, x, 0.51, z, 0.75, 1.03, 0.75, "#59686b");
      this.piece(pole, x, 1.06, z, 0.8, 0.1, 0.8, "#88908a");
      this.solid(x, z, 0.76, 0.76, 1.1);
    }
    for (const [x, z] of [
      [-3, -3],
      [-2, -6],
      [4, -32],
      [3, -31],
      [-42, -53],
    ]) {
      this.piece(pole, x, 0.3, z, 0.31, 0.6, 0.31, "#b46648");
      this.piece(pole, x, 0.37, z, 0.33, 0.105, 0.33, "#ecc3a5");
      this.block(x, 0.1, z, 0.48, 0.12, 0.48, "#4c4343");
    }
    for (const [x, z] of [
      [-4, -38],
      [3, 63],
      [-42, 13],
    ]) {
      this.wall(x, z, 2.8, 0.66, 1, "#8f8580");
      for (let j = -1; j <= 1; j++)
        this.piece(
          box,
          x + j * 0.73,
          0.65,
          z + 0.344,
          0.27,
          0.78,
          0.028,
          "#b69c65",
          0,
          false,
          -0.38,
        );
    }
    for (let i = 0; i < 34; i++) {
      const x = rand() * 8 - 4,
        z = rand() * 135 - 83;
      this.block(
        x,
        0.116,
        z,
        0.11 + rand() * 0.16,
        0.008,
        0.2 + rand() * 0.18,
        i % 3 ? "#998e82" : "#785f58",
        rand() * 6,
      );
    }
    for (const [x, z, txt] of [
      [-5.8, 31, "R. DAS ACÁCIAS"],
      [5.7, -10, "MERCADO"],
      [47, -58, "ESTAÇÃO NORTE"],
    ]) {
      this.piece(pole, x, 1.55, z, 0.09, 3.1, 0.09, "#7b858c");
      this.label(x, 2.83, z + 0.07, txt, 2.2, "#d4e2cd", "#435f61");
    }
    this.light(6.5, 0.73, 38, 3.4, "#ff9253");
    this.pool(6.5, 38, 6, 5, "#e08e52");
  }
  shop(id, x, z, w, d, h, title, accent, front = true) {
    const f = z + d / 2,
      doorWidth = 2.35,
      sideW = (w - doorWidth) / 2;
    this.wall(x, z - d / 2, w, 0.35, h, "#4c5062");
    this.wall(x - w / 2, z, 0.35, d, h, "#646675");
    this.wall(x + w / 2, z, 0.35, d, h, "#525968");
    for (const sign of [-1, 1]) {
      const cx = x + (sign * (doorWidth + sideW)) / 2;
      this.wall(cx, f, sideW, 0.34, h, "#575869");
      this.block(
        cx,
        1.95,
        f + 0.19,
        sideW - 0.7,
        1.45,
        0.035,
        "#9cb7ac",
        0,
        true,
      );
      for (let j = 0; j < 3; j++)
        this.block(
          cx - sideW * 0.32 + j * sideW * 0.32,
          1.96,
          f + 0.23,
          0.09,
          1.48,
          0.05,
          "#323e48",
        );
    }
    for (const sign of [-1, 1]) {
      const cx = x + (sign * (doorWidth + sideW)) / 2;
      this.block(cx, 1.23, f + 0.28, sideW - 0.53, 0.12, 0.27, "#9a8c7c");
      for (let j = 0; j < 4; j++) {
        this.block(
          cx,
          1.52 + j * 0.32,
          f + 0.245,
          sideW - 0.68,
          0.035,
          0.035,
          "#6e7476",
        );
      }
      this.block(cx, 2.83, f + 0.57, sideW - 0.3, 0.11, 1.17, accent);
      for (let j = 0; j < 5; j++)
        this.block(
          cx - sideW * 0.42 + j * sideW * 0.2,
          2.72,
          f + 1.1,
          sideW * 0.12,
          0.2,
          0.075,
          "#b68e76",
        );
      this.pool(cx, f + 1.7, 6.5, 4, accent);
    }
    this.block(x - w * 0.39, h + 0.6, z - 0.6, 2, 1.05, 1.5, "#77757b");
    for (let j = 0; j < 6; j++)
      this.block(
        x - w * 0.39 - 0.76 + j * 0.3,
        h + 0.58,
        z + 0.17,
        0.09,
        0.55,
        0.05,
        "#434a52",
      );
    this.block(x + w / 2 - 0.5, 1.77, f + 0.26, 0.23, 3.45, 0.19, "#86777a");
    this.block(x - w / 2 + 1.1, 0.55, f + 0.8, 0.95, 1.05, 0.5, "#716773");
    this.block(x, h + 0.1, z, w + 0.5, 0.25, d + 0.4, "#303d50");
    this.solid(x, z, w + 0.5, d + 0.4, 0.3, h);
    this.block(x, h - 0.1, f + 0.35, w + 0.8, 0.35, 1.15, accent);
    this.label(
      x,
      h + 0.63,
      f + 0.32,
      title,
      Math.min(9, w * 0.88),
      "#fce7ca",
      accent,
    );
    this.block(x, 0.025, z, w, 0.05, d, "#766964");
    this.block(x, h - 0.52, z, 1.4, 0.08, 0.4, "#ffde9f", 0, true);
    const hinge = new T.Group(),
      dm = new T.Mesh(
        new T.BoxGeometry(doorWidth, 2.9, 0.16),
        new T.MeshLambertMaterial({ color: "#895c4c" }),
      );
    dm.position.set(doorWidth / 2, 1.45, 0);
    hinge.position.set(x - doorWidth / 2, 0, f);
    hinge.add(dm);
    const pane = new T.Mesh(
      new T.BoxGeometry(1.53, 0.78, 0.18),
      new T.MeshBasicMaterial({ color: "#798c91" }),
    );
    pane.position.set(doorWidth / 2, 1.95, 0.03);
    hinge.add(pane);
    this.sector(x, z).loose.push(hinge);
    const door = { id, x, z: f, hinge, open: false };
    this.doors.push(door);
    this.doorsById[id] = door;
    this.solid(x, f, doorWidth, 0.28, 2.95, 0, door);
    this.wall(x - w / 2 + 1.2, z, 1.25, d * 0.58, 0.9, "#855b48");
    this.block(x - w / 2 + 1.2, 0.96, z, 1.55, 0.12, d * 0.58, "#a3987f");
    for (let k = 0; k < 3; k++)
      this.prop(
        "crate-small",
        x + w / 2 - 1,
        z - d / 3 + k * 1.5,
        0.5,
        k * 0.12,
      );
  }
  setDoor(id, open) {
    const d = this.doorsById[id];
    if (d) {
      d.open = !!open;
      d.hinge.rotation.y = open ? Math.PI * 0.51 : 0;
    }
  }
  build() {
    // Ground and streets stop at the canal; each section belongs to its own streaming sector.
    for (let x = -120; x < 120; x += 16)
      for (let z = -120; z < 120; z += 16) {
        if (x >= 72 && x < 88) {
          this.block(74, -0.21, z + 8, 4, 0.42, 16, "#414d45");
          this.block(82, -0.66, z + 8, 12, 0.12, 16, "#405975");
          continue;
        }
        this.block(
          x + 8,
          -0.23,
          z + 8,
          16,
          0.45,
          16,
          Math.floor((x + z) / 16) % 3 ? "#394948" : "#414e48",
        );
      }
    // A walkable grassy ridge in the park uses the same height function as physics.
    for (let xx = 52; xx < 74; xx += 11)
      for (let zz = 39; zz < 82; zz += 10.75) {
        const geo = new T.PlaneGeometry(11, 10.75, 7, 7);
        geo.rotateX(-Math.PI / 2);
        let pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++)
          pos.setY(
            i,
            ground(xx + 5.5 + pos.getX(i), zz + 5.375 + pos.getZ(i)) + 0.005,
          );
        geo.computeVertexNormals();
        this.piece(geo, xx + 5.5, 0, zz + 5.375, 1, 1, 1, "#4a5c50");
      }
    const xs = [-45, 0, 45],
      zs = [-60, -12, 30];
    for (const x of xs)
      for (let z = -108; z < 108; z += 12) {
        this.block(x, 0.018, z + 6, 9, 0.036, 12, "#424555");
        for (const s of [-1, 1])
          this.block(x + s * 5.25, 0.06, z + 6, 1.5, 0.12, 12, "#676774");
        this.block(x, 0.043, z + 5, 0.11, 0.02, 3, "#a89c83");
      }
    for (const z of zs)
      for (let x = -108; x < 108; x += 12) {
        if (x >= 72 && z !== 30) continue;
        this.block(x + 6, 0.067, z, 12, 0.05, 8.6, "#454756");
        if (!xs.some((a) => Math.abs(x + 6 - a) < 7))
          for (const s of [-1, 1])
            this.block(x + 6, 0.07, z + s * 5, 12, 0.13, 1.4, "#6a6974");
        this.block(x + 6, 0.1, z, 3, 0.012, 0.1, "#a89c83");
      }
    for (const x of xs)
      for (const z of zs)
        for (let a = -3; a <= 3; a++)
          this.block(x + a, 0.111, z + 6, 0.48, 0.012, 1.5, "#b8afa5");
    for (const x of xs)
      for (let z = -96; z < 107; z += 22)
        this.lamp(
          x + (Math.floor((z + 96) / 22) % 2 ? 5.1 : -5.1),
          z,
          x === 0 ? 1 : -1,
        );
    for (let z = -105; z < 108; z += 8) {
      for (const x of [75.65, 88.35])
        this.block(x, -0.36, z, 0.7, 1, 8, "#65676b");
      this.block(
        80 + rand() * 5,
        -0.585,
        z,
        2 + rand() * 2,
        0.018,
        0.11,
        "#728ba0",
      );
    }
    for (const z of [24.8, 35.2]) {
      this.block(82, 0.7, z, 13, 0.13, 0.15, "#8c7670");
      for (let x = 76; x <= 88; x += 2)
        this.block(x, 0.38, z, 0.12, 0.75, 0.12, "#6b6870");
    }
    this.shop("mercado", -18, -24, 14, 11, 4.1, "MERCADO AURORA", "#aa564c");
    this.shop("oficina", 17, 16, 12, 10, 3.85, "OFICINA REIS", "#40736d");
    this.shop("farmacia", -19, 17, 11, 9, 4.2, "FARMÁCIA", "#77536a");
    this.prop("tent_detailedOpen", 9, 41, 3.1, Math.PI);
    this.prop("bed", 8, 40, 1, Math.PI / 2);
    this.prop("campfire_logs", 6.5, 38, 0.27);
    this.piece(sphere, 6.5, 0.39, 38, 0.41, 0.64, 0.39, "#ffc084", 0, true);
    this.label(9, 3.27, 42.8, "POSTO MÉDICO", 5.3, "#fff2da", "#994b48");
    this.wall(12, 37, 1.2, 0.8, 0.9, "#955c44");
    for (const [x, z] of [
      [-27, 49],
      [-14, 57],
      [-33, 68],
      [-58, 51],
      [-60, 72],
      [-80, 48],
      [23, 48],
      [25, 70],
      [60, -40],
      [-72, -35],
      [-32, -74],
    ]) {
      this.prop(
        x % 2 ? "unit-house" : "unit-mansion",
        x,
        z,
        5.6 + (Math.abs(x) % 3) * 0.62,
        0,
        0,
        4.8,
      );
      this.prop("tree_oak", x - 5, z + 1, 5.5, 0.8, 0, 0.65);
      for (let k = -1; k <= 1; k++)
        this.prop("fence_planks", x + k * 2.9, z + 6, 0.99, 0, 0, 0);
      this.solid(x, z + 6, 8.5, 0.3, 1);
    }
    // Apartment footprints, alternating illuminated panes and rooftop water tanks.
    for (const [x, z, h, w, d] of [
      [-18, -48, 14, 13, 9],
      [17, -44, 17, 12, 11],
      [30, -33, 10, 8, 8],
      [-31, -42, 9, 6, 9],
      [-65, -77, 18, 12, 11],
      [-65, -48, 12, 12, 9],
      [17, -80, 14, 12, 10],
      [62, -83, 11, 11, 10],
    ]) {
      this.wall(x, z, w, d, h, "#55546a");
      this.block(x, h + 0.2, z, w + 0.6, 0.42, d + 0.5, "#393d4e");
      this.block(x + w * 0.18, h + 0.9, z, 2.3, 1.6, 2, "#5c5860");
      for (let yy = 2; yy < h - 0.8; yy += 2.7)
        for (let xx = -w / 2 + 1.4; xx <= w / 2 - 1; xx += 2.6) {
          const lit = rand() > 0.47;
          this.block(
            x + xx,
            yy,
            z + d / 2 + 0.03,
            1.1,
            1.25,
            0.045,
            lit ? (rand() > 0.4 ? "#d69b80" : "#89aaa9") : "#353d50",
            0,
            lit,
          );
          if (xx < 0)
            this.block(
              x + w / 2 + 0.03,
              yy,
              z + xx,
              0.04,
              1.15,
              1,
              lit ? "#a37e74" : "#3a4150",
              0,
              lit,
            );
        }
      this.block(x, 1.1, z + d / 2 + 0.06, 1.6, 2.2, 0.09, "#343745");
    }
    for (let i = 0; i < 410; i++) {
      let x = rand() * 215 - 108,
        z = rand() * 212 - 106;
      if (
        (x > 74 && x < 90) ||
        xs.some((a) => Math.abs(a - x) < 7) ||
        zs.some((a) => Math.abs(a - z) < 7) ||
        !(
          x < -79 ||
          x > 91 ||
          z > 79 ||
          z < -91 ||
          (x > 51 && z > 37 && z < 76) ||
          (x < -53 && z > -10 && z < 24)
        )
      )
        continue;
      if (Math.hypot(x - 57, z - 53) < 4) continue;
      const trees = [
        "tree_pineTallA",
        "tree_pineRoundC",
        "tree_oak",
        "tree_default",
        "tree_thin",
      ];
      const id = trees[i % 5];
      this.prop(id, x, z, 4 + rand() * 7, rand() * 6, 0, 0.68);
      this.prop(
        i % 3 ? "plant_bush" : "rock_largeA",
        x + 2,
        z + 0.5,
        0.4 + rand() * 0.6,
        rand() * 6,
      );
    }
    for (let i = 0; i < 42; i++) {
      let a = (i / 42) * Math.PI * 2;
      this.prop(
        i % 4 ? "grass-hill" : "stone-hill",
        Math.sin(a) * 134,
        Math.cos(a) * 134,
        8 + rand() * 14,
        a,
        -6,
      );
    }
    this.streetLife();
    this.prop("unit-tower", 48, -78, 7, 0, 0, 3);
    this.radioTower(43, -79);
    this.label(43, 2.6, -73.6, "RÁDIO  88.4", 4.6, "#d5ebe2", "#486c6c");
    this.wall(43, -74.1, 2.2, 0.85, 1.3, "#777e7d");
    this.block(43, 1.5, -74.1, 1.4, 0.4, 0.55, "#9da999");
    this.prop("log_stack", 69, -42, 1.5);
    this.block(75, -0.1, -40, 5, 0.24, 6, "#8e7565");
    for (const c of crates) {
      const m = model("crate-medium", 0.72);
      m.position.set(c.x, 0.08 + Math.max(0, ground(c.x, c.z)), c.z);
      this.sector(c.x, c.z).loose.push(m);
      this.crateObjects.set(c.id, m);
      this.solid(c.x, c.z, 0.95, 1.45, 0.76, Math.max(0, ground(c.x, c.z)));
    }
  }
  radioTower(x, z) {
    for (const dx of [-1, 1])
      for (const dz of [-1, 1])
        this.piece(
          pole,
          x + dx * 0.94,
          8,
          z + dz * 0.94,
          0.14,
          16,
          0.14,
          "#909399",
        );
    for (let i = 0; i < 7; i++) {
      let y = i * 2.1 + 0.9;
      this.block(x, y, z, 2.05, 0.13, 2.05, "#656874");
      for (const dz of [-1, 1])
        this.piece(
          box,
          x,
          y + 1,
          z + dz,
          0.1,
          2.83,
          0.1,
          "#8b797b",
          0,
          false,
          i % 2 ? 0.72 : -0.72,
        );
    }
    this.piece(pole, x, 18, z, 0.13, 5, 0.13, "#ad8e90");
    this.piece(sphere, x, 20.5, z, 0.45, 0.45, 0.45, "#ff756b", 0, true);
    this.light(x, 20.5, z, 3, "#ff604b");
  }
  instantiate(sec, reduced) {
    sec.reduced = reduced;
    const grp = new T.Group(),
      merged = [[], []];
    for (const b of sec.batches.values()) {
      if (
        reduced &&
        (b.geo === props.get("grass_large").geo ||
          b.geo === props.get("plant_bush").geo ||
          b.geo === props.get("fence_planks").geo)
      )
        continue;
      if (b.instances.length >= 5 && b.geo !== box && b.geo !== pole) {
        const mat = b.geo.getAttribute("color") ? palette : regular,
          im = new T.InstancedMesh(b.geo, mat, b.instances.length);
        for (let i = 0; i < b.instances.length; i++) {
          im.setMatrixAt(i, b.instances[i][0]);
          if (!b.geo.getAttribute("color")) im.setColorAt(i, b.instances[i][1]);
        }
        im.computeBoundingSphere();
        grp.add(im);
      } else
        for (const [m, c] of b.instances)
          merged[+b.glow].push(tintGeom(b.geo, c, m));
    }
    for (let i = 0; i < 2; i++)
      if (merged[i].length) {
        let geo = mergeGeometries(merged[i]);
        for (const g of merged[i]) g.dispose();
        geo.computeBoundingSphere();
        let mesh = new T.Mesh(geo, i ? luminous : regular);
        mesh.userData.baked = true;
        grp.add(mesh);
      }
    for (const m of sec.loose) {
      if (reduced && (m.isSprite || m.geometry === lightPlane)) continue;
      grp.add(m);
    }
    sec.root = grp;
    this.scene.add(grp);
  }
  stream(x, z, range) {
    const center = key(x, z) + ":" + range;
    if (this.clearKey === center) return;
    this.clearKey = center;
    const cx = Math.floor(x / step) * step + 16,
      cz = Math.floor(z / step) * step + 16;
    for (const [k, s] of this.sectors) {
      const distance = Math.hypot(s.x - cx, s.z - cz),
        near = distance < range + 22,
        reduced = distance > 56;
      if (s.root && (!near || s.reduced !== reduced)) {
        s.root.removeFromParent();
        for (const o of s.root.children) {
          if (o.userData.baked) o.geometry.dispose();
          if (o.isInstancedMesh) o.dispose();
        }
        s.root.clear();
        s.root = null;
        this.active.delete(k);
      }
      if (near && !s.root) {
        this.instantiate(s, reduced);
        this.active.add(k);
      }
    }
  }

  district(x, z) {
    if (x > 70) return "Canal do Leste";
    if (z > 44 && x < 32) return "Vila das Acácias";
    if (x > 49 && z > 20) return "Parque das Antenas";
    if (z < -57) return "Estação Norte";
    if (z < 0) return "Centro Velho";
    if (x > 10) return "Pátio da Oficina";
    return "Abrigo Santa Íria";
  }
}
