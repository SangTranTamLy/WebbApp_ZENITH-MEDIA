import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { StudioState } from "./state";
export function createWorld(
  renderer: T.WebGLRenderer,
  onImageUnavailable: () => void,
) {
  const scene = new T.Scene();
  const studio = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(studio, 0.04);
  scene.environment = reflection.texture;
  scene.environmentIntensity = 1.05;
  pmrem.dispose();
  studio.dispose();
  scene.add(new T.HemisphereLight(0xfff0d7, 0x5b493e, 1.25));
  const key = new T.DirectionalLight(0xffead3, 3.1);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new T.DirectionalLight(0xe6eaff, 2.5);
  rim.position.set(4, 2, -2);
  scene.add(rim);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(4.15, 2.05),
    new T.ShaderMaterial({
      uniforms: { strength: { value: 0.26 } },
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 vUv;uniform float strength;void main(){vec2 d=(vUv-.5)*2.;gl_FragColor=vec4(.16,.09,.05,exp(-5.*dot(d,d))*strength);}",
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.48;
  scene.add(shadow);
  const frame = new T.Group(),
    picture = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const matte = new T.MeshStandardMaterial({
    color: 0x322824,
    roughness: 0.36,
    metalness: 0.65,
  });
  frame.add(new T.Mesh(new T.BoxGeometry(3.12, 1.93, 0.09), matte));
  const art = new T.Mesh(new T.PlaneGeometry(2.92, 1.643), picture);
  art.visible = false;
  art.position.z = 0.051;
  frame.add(art);
  const holes = new T.InstancedMesh(
    new T.BoxGeometry(0.105, 0.047, 0.016),
    new T.MeshStandardMaterial({
      color: 0xb59679,
      metalness: 0.55,
      roughness: 0.42,
    }),
    24,
  );
  const t = new T.Object3D();
  for (let i = 0; i < 24; i++) {
    t.position.set(((i % 12) - 5.5) * 0.25, i < 12 ? 0.894 : -0.894, 0.052);
    t.updateMatrix();
    holes.setMatrixAt(i, t.matrix);
  }
  frame.add(holes);
  scene.add(frame);
  let revision = 0,
    disposed = false,
    currentSource = "";
  function image(poster: HTMLImageElement | null, refresh: () => void) {
    const src =
      poster?.complete && poster.naturalWidth ? poster.currentSrc : "";
    if (disposed || currentSource === src) return;
    currentSource = src;
    const id = ++revision;
    picture.map?.dispose();
    picture.map = null;
    picture.needsUpdate = true;
    art.visible = false;
    refresh();
    if (!src || !poster) return;

    function apply(texture: T.Texture) {
      if (disposed || id !== revision) {
        texture.dispose();
        return;
      }
      texture.colorSpace = T.SRGBColorSpace;
      const img = texture.image as ImageBitmap | HTMLImageElement;
      const aspect = img.width / img.height;
      if (aspect > 16 / 9) {
        texture.repeat.x = 16 / 9 / aspect;
        texture.offset.x = (1 - texture.repeat.x) / 2;
      } else {
        texture.repeat.y = aspect / (16 / 9);
        texture.offset.y = (1 - texture.repeat.y) / 2;
      }
      texture.needsUpdate = true;
      picture.map = texture;
      picture.needsUpdate = true;
      art.visible = true;
      refresh();
    }
    function loadSource() {
      if (disposed || id !== revision) return;
      new T.TextureLoader().load(src, apply, undefined, () => {
        if (!disposed && id === revision) onImageUnavailable();
      });
    }
    // Responsive images have CSS dimensions. WebGL needs the decoded pixels.
    if (
      typeof createImageBitmap === "function" &&
      (new URL(src).origin === location.origin ||
        poster.crossOrigin === "anonymous")
    ) {
      void createImageBitmap(poster, {
        imageOrientation: "flipY",
        premultiplyAlpha: "none",
      })
        .then((bitmap) => {
          const texture = new T.Texture(bitmap);
          texture.flipY = false;
          texture.addEventListener("dispose", () => bitmap.close());
          apply(texture);
        })
        .catch(loadSource);
    } else {
      loadSource();
    }
  }
  function update(
    s: StudioState,
    halfWidth: number,
    halfHeight: number,
    viewportHeight: number,
  ) {
    const enter = s.frameEntry;
    frame.visible = art.visible && enter > 0.001;
    const pixel = (2 * halfHeight) / viewportHeight;
    const topInset = Math.min(24, viewportHeight * 0.055);
    const controlsInset = viewportHeight < 320 ? 54 : 68;
    const available = Math.max(
      viewportHeight * 0.4,
      viewportHeight - topInset - controlsInset,
    );
    // The tilted frame is taller than its face. Reserve the controls in CSS pixels.
    const size = Math.min((halfWidth * 1.7) / 3.12, (available * pixel) / 2.3);
    frame.position.set(
      (halfWidth + size) * (1 - enter),
      ((controlsInset - topInset) * pixel) / 2 + 0.025 * Math.sin(s.time * 0.4),
      -0.12,
    );
    frame.rotation.set(
      -0.055 + 0.18 * (1 - enter),
      -0.17 + (1 - enter) * 0.92,
      -0.075,
    );
    frame.scale.setScalar(size * (0.78 + 0.22 * enter));
    shadow.material.uniforms.strength.value = 0.25 - 0.09 * enter;
  }
  function dispose() {
    disposed = true;
    reflection.dispose();
    const geometries = new Set<T.BufferGeometry>(),
      materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    scene.traverse((object) => {
      if (object instanceof T.Mesh) {
        geometries.add(object.geometry);
        for (const mat of [object.material].flat()) {
          materials.add(mat);
          if (mat.map) textures.add(mat.map);
        }
      }
    });
    for (const texture of textures) texture.dispose();
    for (const mat of materials) mat.dispose();
    for (const geo of geometries) geo.dispose();
  }
  return {
    scene,
    image,
    update,
    dispose,
    get frameReady() {
      return art.visible;
    },
  };
}
