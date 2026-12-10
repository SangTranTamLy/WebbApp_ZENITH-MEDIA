import { OrthographicCamera } from "three";
import { ease, type StudioState } from "./state";
export function createCamera() {
  const camera = new OrthographicCamera(-3, 3, 2, -2, 0.1, 40);
  let aspect = 1;
  let viewportHeight = 1;
  return {
    camera,
    get viewportHeight() {
      return viewportHeight;
    },
    resize(width: number, height: number) {
      viewportHeight = Math.max(height, 1);
      aspect = width / viewportHeight;
    },
    update(state: StudioState) {
      const expanded = ease(0, 1, state.phase),
        end = ease(1, 2, state.phase);
      const height =
        Math.max(1.65, 1.94 / Math.max(0.75, aspect)) +
        0.18 * expanded +
        0.06 * end;
      camera.left = -height * aspect;
      camera.right = height * aspect;
      camera.top = height;
      camera.bottom = -height;
      camera.position.set(0.08, 1.03 + 0.22 * expanded, 7.2);
      camera.lookAt(0, -0.04, 0);
      camera.updateProjectionMatrix();
    },
  };
}
