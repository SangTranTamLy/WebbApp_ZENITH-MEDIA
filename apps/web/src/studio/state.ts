export type StudioState = ReturnType<typeof createStudioState>;
export function createStudioState() {
  return {
    running: true,
    time: 0,
    phase: 0,
    targetPhase: 0,
    lensExit: 0,
    frameEntry: 0,
    pointerX: 0,
    pointerY: 0,
    tiltX: 0,
    tiltY: 0,
  };
}
export const clamp = (v: number, min = 0, max = 1) =>
  Math.max(min, Math.min(max, v));
export function ease(start: number, end: number, value: number) {
  const u = clamp((value - start) / (end - start));
  return u * u * (3 - 2 * u);
}
export function advance(
  state: StudioState,
  seconds: number,
  frameReady: boolean,
) {
  const dt = Math.min(0.05, Math.max(0, seconds)),
    follow = 1 - Math.exp(-dt * 7);
  if (state.running) state.time += dt;
  const target = frameReady
    ? state.targetPhase
    : Math.min(1, state.targetPhase);
  state.phase += (target - state.phase) * follow;
  state.lensExit = ease(1, 1.62, state.phase);
  state.frameEntry = ease(1.3, 1.95, state.phase);
  state.tiltX += (state.pointerX - state.tiltX) * follow;
  state.tiltY += (state.pointerY - state.tiltY) * follow;
  return Math.abs(target - state.phase) > 0.001;
}
