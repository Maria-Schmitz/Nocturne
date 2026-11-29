import * as T from "three";
import { GLTFLoader } from "../vendor/GLTFLoader.js";
export const models = new Map(),
  props = new Map();
const packs = {
  people:
    "Casual3_Female Zombie_Male Zombie_Female Doctor_Female_Young Worker_Male BlueSoldier_Male",
  hex: "unit-house unit-mansion unit-tower grass-hill stone-hill",
  nature:
    "canoe canoe_paddle tent_detailedOpen tree_pineTallA tree_pineRoundC tree_oak tree_default tree_thin rock_largeA plant_bush grass_large tree_pineSmallA bed log_stack campfire_logs fence_planks crop_carrot",
  blaster: "blaster-a blaster-k crate-medium crate-small clip-small",
};
export async function loadAssets(progress) {
  const loader = new GLTFLoader(),
    jobs = Object.entries(packs).flatMap(([pack, list]) =>
      list.split(" ").map((name) => ({ name, pack })),
    );
  let complete = 0,
    next = 0;
  async function worker() {
    while (next < jobs.length) {
      const { name, pack } = jobs[next++];
      const asset = await loader.loadAsync(
        "./assets/" + pack + "/" + name + ".glb",
      );
      if (pack === "people") models.set(name, asset);
      else {
        const mesh = asset.scene.children[0];
        mesh.geometry.computeBoundingBox();
        const size = mesh.geometry.boundingBox.getSize(new T.Vector3());
        props.set(name, { geo: mesh.geometry, size });
      }
      progress(++complete / jobs.length);
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
}
export const palette = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
export function model(name, height) {
  const p = props.get(name),
    m = new T.Mesh(p.geo, palette);
  m.scale.setScalar(height / p.size.y);
  return m;
}
