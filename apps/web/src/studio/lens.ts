import * as T from "three";
import { ease, type StudioState } from "./state";

// All optical elements sit on the same local Z axis. Each cell retains its
// assembled position and its own travel along the focusing helicoid.
export function createLens() {
  const root = new T.Group();
  const gunmetal = new T.MeshStandardMaterial({
    color: 0x302b2b,
    metalness: 0.88,
    roughness: 0.25,
  });
  const black = new T.MeshStandardMaterial({
    color: 0x18191a,
    metalness: 0.42,
    roughness: 0.47,
  });
  const brass = new T.MeshStandardMaterial({
    color: 0xbd8156,
    metalness: 0.91,
    roughness: 0.22,
  });
  const steel = new T.MeshStandardMaterial({
    color: 0xc4c2bb,
    metalness: 0.96,
    roughness: 0.23,
  });
  const tick = new T.MeshStandardMaterial({
    color: 0xe4d8b9,
    roughness: 0.44,
    metalness: 0.23,
  });
  const coated = new T.MeshPhysicalMaterial({
    color: 0x203337,
    metalness: 0.48,
    roughness: 0.13,
    clearcoat: 1,
    iridescence: 0.85,
    iridescenceIOR: 1.45,
    envMapIntensity: 1.65,
    transparent: true,
    opacity: 0.39,
  });
  const amber = coated.clone();
  amber.color.set(0x775b43);
  amber.opacity = 0.64;
  const aperture = new T.MeshStandardMaterial({
    color: 0x3f413b,
    metalness: 0.86,
    roughness: 0.32,
    side: T.DoubleSide,
  });
  const cells: { group: T.Group; z: number; travel: number }[] = [];
  function cell(z: number, travel: number) {
    const group = new T.Group();
    group.position.z = z;
    root.add(group);
    cells.push({ group, z, travel });
    return group;
  }
  function ring(
    parent: T.Group,
    outer: number,
    inner: number,
    depth: number,
    z: number,
    material: T.Material,
  ) {
    const b = Math.min(0.025, depth / 4, (outer - inner) / 4);
    const profile = [
      [inner, -depth / 2],
      [outer - b, -depth / 2],
      [outer, -depth / 2 + b],
      [outer, depth / 2 - b],
      [outer - b, depth / 2],
      [inner, depth / 2],
      [inner, -depth / 2],
    ];
    const mesh = new T.Mesh(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        96,
      ),
      material,
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = z;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function marks(
    parent: T.Group,
    count: number,
    radius: number,
    z: number,
    depth: number,
    material: T.Material,
    major = false,
  ) {
    const geo = new T.BoxGeometry(1, 1, 1),
      band = new T.InstancedMesh(geo, material, count),
      tile = new T.Object3D();
    for (let i = 0; i < count; i++) {
      const theta = (2 * Math.PI * i) / count;
      tile.position.set(radius * Math.cos(theta), radius * Math.sin(theta), z);
      tile.rotation.z = theta;
      tile.scale.set(
        0.024,
        major && i % 5 === 0 ? 0.026 : 0.014,
        major && i % 5 === 0 ? depth * 1.8 : depth,
      );
      tile.updateMatrix();
      band.setMatrixAt(i, tile.matrix);
    }
    parent.add(band);
  }
  function glass(parent: T.Group, r: number, z: number, material: T.Material) {
    const profile: T.Vector2[] = [];
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      profile.push(new T.Vector2(Math.max(0.0001, r * u), 0.095 * (1 - u * u)));
    }
    profile.push(new T.Vector2(r, -0.035), new T.Vector2(0.0001, -0.06));
    const mesh = new T.Mesh(new T.LatheGeometry(profile, 80), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = z;
    parent.add(mesh);
  }
  const mount = cell(-0.9, -1.28);
  ring(mount, 0.91, 0.57, 0.18, 0, steel);
  ring(mount, 0.99, 0.72, 0.08, 0.08, gunmetal);
  marks(mount, 12, 0.91, -0.015, 0.15, brass);
  const well = new T.Mesh(
    new T.CircleGeometry(0.69, 72),
    new T.MeshBasicMaterial({ color: 0x0c1015 }),
  );
  well.position.z = -0.07;
  mount.add(well);
  const body = cell(-0.48, -0.66);
  ring(body, 1.09, 0.77, 0.64, 0, gunmetal);
  ring(body, 1.115, 0.91, 0.07, -0.22, brass);
  marks(body, 108, 1.09, 0.005, 0.26, black);
  marks(body, 60, 1.084, 0.235, 0.065, tick, true);
  const diaphragm = cell(-0.04, -0.03);
  ring(diaphragm, 1.025, 0.71, 0.16, 0, brass);
  ring(diaphragm, 0.91, 0.72, 0.13, 0.04, black);
  const blades: T.Group[] = [];
  for (let i = 0; i < 9; i++) {
    const base = new T.Group();
    base.rotation.z = (2 * Math.PI * i) / 9;
    diaphragm.add(base);
    const pivot = new T.Group();
    pivot.position.set(0.68, 0, 0.005 + i * 0.001);
    base.add(pivot);
    const shape = new T.Shape();
    shape.moveTo(0.04, 0.08);
    shape.quadraticCurveTo(-0.36, 0.22, -0.64, -0.02);
    shape.quadraticCurveTo(-0.36, -0.21, 0.03, -0.18);
    shape.closePath();
    pivot.add(new T.Mesh(new T.ShapeGeometry(shape, 12), aperture));
    blades.push(pivot);
  }
  const mid = cell(0.2, 0.56);
  ring(mid, 1.005, 0.76, 0.1, 0, gunmetal);
  glass(mid, 0.79, 0.02, amber);
  const front = cell(0.53, 1.1);
  ring(front, 1.15, 0.79, 0.48, 0, black);
  ring(front, 1.165, 0.98, 0.09, -0.14, gunmetal);
  marks(front, 144, 1.149, 0.025, 0.27, gunmetal);
  ring(front, 1.14, 0.91, 0.09, 0.2, brass);
  ring(front, 1.09, 0.79, 0.07, 0.255, black);
  for (let i = 0; i < 4; i++)
    ring(
      front,
      0.93 - i * 0.033,
      0.915 - i * 0.033,
      0.018,
      0.265 - i * 0.017,
      gunmetal,
    );
  glass(front, 0.8, 0.13, coated);
  for (let i = 0; i < 6; i++)
    ring(
      front,
      0.77 - i * 0.085,
      0.759 - i * 0.085,
      0.009,
      0.09 - i * 0.031,
      i % 3 === 0 ? gunmetal : black,
    );
  // Engraving on the front bezel follows the physical circumference.
  const label = document.createElement("canvas");
  label.width = 512;
  label.height = 512;
  const ink = label.getContext("2d");
  if (ink) {
    ink.translate(256, 256);
    ink.fillStyle = "#eee5d3";
    ink.font = "600 19px sans-serif";
    ink.textAlign = "center";
    const chars =
      "ZENITH   •   MOTION OPTICS   •   ZENITH   •   MOTION OPTICS   •   ";
    for (let i = 0; i < chars.length; i++) {
      const a = (i / chars.length) * Math.PI * 2;
      ink.save();
      ink.rotate(a);
      ink.fillText(chars[i], 0, -214);
      ink.restore();
    }
    const texture = new T.CanvasTexture(label);
    texture.colorSpace = T.SRGBColorSpace;
    const material = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const lettering = new T.Mesh(new T.PlaneGeometry(2.22, 2.22), material);
    lettering.position.z = 0.302;
    front.add(lettering);
  }
  const dot = new T.Mesh(
    new T.SphereGeometry(0.046, 14, 10),
    new T.MeshStandardMaterial({ color: 0xcc4728, roughness: 0.31 }),
  );
  dot.position.set(0.75, 0.862, 0.07);
  front.add(dot);
  function update(state: StudioState, halfWidth: number) {
    const spread = ease(0.03, 0.96, state.phase);
    root.visible = state.lensExit < 1;
    if (!root.visible) return;
    const idle = Math.sin(state.time * 0.35);
    for (const part of cells)
      part.group.position.z = part.z + part.travel * spread;
    front.rotation.z = 0.12 * spread + 0.035 * idle;
    for (const blade of blades)
      blade.rotation.z =
        -0.17 + 0.35 * spread + 0.045 * Math.sin(state.time * 0.65);
    root.rotation.set(
      -0.35 - 0.56 * spread + state.tiltY * 0.065,
      0.55 + 0.3 * spread + 0.055 * idle + state.tiltX * 0.11,
      -0.32 + 0.12 * spread,
    );
    // Leave through the left edge of the actual camera viewport.
    root.position.set(
      -state.lensExit * (halfWidth + 1.55),
      0.045 * idle - 0.12 * spread,
      0,
    );
    root.scale.setScalar((1 - 0.23 * spread) * (1 - 0.54 * state.lensExit));
  }
  return { root, update };
}
