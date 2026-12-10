import { WebGLRenderer, ACESFilmicToneMapping, SRGBColorSpace } from "three";
import { createCamera } from "./camera";
import { createLens } from "./lens";
import { createWorld } from "./world";
import { advance, type StudioState } from "./state";
export function mountStudio(
  canvas: HTMLCanvasElement,
  state: StudioState,
  onLost: () => void,
) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const world = createWorld(renderer, () => {
      dead = true;
      onLost();
    }),
    lens = createLens(),
    rig = createCamera();
  world.scene.add(lens.root);
  let frame = 0,
    near = true,
    last = 0,
    dead = false;
  function draw(time: number) {
    frame = 0;
    if (dead || !near || document.hidden) return;
    const moving = advance(
      state,
      last ? (time - last) / 1000 : 0,
      world.frameReady,
    );
    last = time;
    rig.update(state);
    lens.update(state, rig.camera.right);
    world.update(state, rig.camera.right, rig.camera.top, rig.viewportHeight);
    renderer.render(world.scene, rig.camera);
    if (state.running || moving) wake();
  }
  function wake() {
    if (!dead && near && !document.hidden && !frame)
      frame = requestAnimationFrame(draw);
  }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (width && height) {
      renderer.setSize(width, height, false);
      rig.resize(width, height);
      wake();
    }
  }
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  resize();
  const visible = new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    last = 0;
    if (near) wake();
  });
  visible.observe(canvas);
  const visibility = () => {
    last = 0;
    wake();
  };
  const lost = (event: Event) => {
    event.preventDefault();
    dead = true;
    onLost();
  };
  document.addEventListener("visibilitychange", visibility);
  canvas.addEventListener("webglcontextlost", lost);
  return {
    wake,
    image: (poster: HTMLImageElement | null) => world.image(poster, wake),
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      size.disconnect();
      visible.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      canvas.removeEventListener("webglcontextlost", lost);
      world.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
