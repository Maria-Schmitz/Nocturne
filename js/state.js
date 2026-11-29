const SAVE = "nocturne.ultima-frequencia.1",
  PREF = SAVE + ".options";
export const defaults = {
  quality: "Médio",
  range: 77,
  resolution: 1,
  shadows: true,
  effects: true,
  fps: false,
  master: 0.65,
  ambient: 0.32,
  sfx: 0.7,
  sensitivity: 1,
};
export const items = {
  bat: {
    name: "Remo de madeira",
    image: "canoe_paddle",
    damage: 30,
    reach: 2.9,
    interval: 0.47,
    clip: "SwordSlash",
  },
  pistol: {
    name: "Pistola de pulso",
    image: "blaster-k",
    damage: 42,
    reach: 35,
    interval: 0.29,
    mag: 8,
    reload: 1.15,
  },
  rifle: {
    name: "Carabina de pulso",
    image: "blaster-a",
    damage: 57,
    reach: 52,
    interval: 0.37,
    mag: 12,
    reload: 1.65,
  },
  ammo: { name: "Células", image: "clip-small" },
  med: { name: "Curativo", image: "curativo" },
  food: { name: "Alimento", image: "crop_carrot" },
  fuse: { name: "Fusível de rádio", image: "fusivel" },
  serum: { name: "Antibiótico", image: "antibiotico" },
};
export const fresh = () => ({
  version: 1,
  x: 2.2,
  z: 39,
  yaw: 0.1,
  hp: 100,
  stamina: 100,
  selected: 0,
  slots: [
    { id: "bat", n: 1 },
    null,
    { id: "med", n: 1 },
    { id: "food", n: 2 },
    ...Array(14).fill(null),
  ],
  mag: { pistol: 0, rifle: 0 },
  quest: 0,
  side: 0,
  opened: {},
  doors: {},
  dead: {},
  people: {},
  vehicles: {},
  kills: 0,
});
export function readSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE));
    return s?.version === 1 && s.hp > 0 && s.slots?.length === 18 ? s : null;
  } catch {
    return null;
  }
}
export function save(s) {
  try {
    localStorage.setItem(SAVE, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}
export function options() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(PREF)) };
  } catch {
    return { ...defaults };
  }
}
export function saveOptions(o) {
  try {
    localStorage.setItem(PREF, JSON.stringify(o));
  } catch {}
}
export function count(s, id) {
  return s.slots.reduce((n, i) => n + (i?.id === id ? i.n : 0), 0);
}
export function add(s, id, n) {
  let slot = s.slots.find((i) => i?.id === id);
  if (slot) slot.n += n;
  else {
    let idx = s.slots.indexOf(null);
    if (idx < 0) return false;
    s.slots[idx] = { id, n };
  }
  return true;
}
export function take(s, id, n = 1) {
  if (count(s, id) < n) return false;
  for (let i = 0; i < s.slots.length && n; i++) {
    let item = s.slots[i];
    if (item?.id !== id) continue;
    let used = Math.min(n, item.n);
    item.n -= used;
    n -= used;
    if (!item.n) s.slots[i] = null;
  }
  return true;
}
export const missions = [
  ["Última frequência", "Fale com Lia no abrigo.", 3.5, 37],
  ["Peça de reposição", "Encontre o fusível no Mercado Aurora.", -18, -24],
  ["Um sinal no escuro", "Entregue o fusível a Bento na oficina.", 17, 24],
  ["Última transmissão", "Ative o transmissor na torre norte.", 43, -73],
  ["Sinal restabelecido", "O abrigo está no ar. Explore Santa Íria.", 2, 36],
];
export const controls = [
  ["W A S D", "Mover / dirigir"],
  ["Mouse", "Girar a câmera"],
  ["Shift", "Alternar corrida"],
  ["Espaço", "Pular / frear"],
  ["Clique esquerdo", "Atacar ou usar item"],
  ["Clique direito", "Mirar com arma"],
  ["1–9 / roda", "Selecionar item"],
  ["E", "Interagir / entrar / sair"],
  ["R", "Recarregar"],
  ["Tab", "Abrir mochila"],
  ["Esc", "Pausar / voltar"],
];
