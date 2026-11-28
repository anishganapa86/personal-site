/*
 * Adaptive quality. Some machines draw the page without a GPU (no graphics
 * driver, VMs, remote desktop) or simply can't keep up; there the mouse
 * spotlight, the nav's blend mode and the panel's live blur cost far more
 * than they're worth. When we detect that, add `lite` to <html> and the CSS
 * swaps those for cheaper look-alikes. Capable devices keep everything.
 */

const SOFTWARE_RENDERER = /swiftshader|basic render|llvmpipe|softpipe|software|warp/i;
const SLOW_FRAME_MS = 28; // median frame slower than ~36fps

const root = document.documentElement;
const goLite = () => root.classList.add('lite');

function softwareRendered(): boolean {
  try {
    const canvas = document.createElement('canvas');
    // returns null when the browser would fall back to software rendering
    const gl = canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true }) as WebGLRenderingContext | null;
    if (!gl) return true;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return SOFTWARE_RENDERER.test(renderer);
  } catch {
    return false;
  }
}

// Watch real frame pacing for a moment after load; only counts while the tab is visible.
function sampleFrames() {
  const deltas: number[] = [];
  let last = 0;
  const tick = (now: number) => {
    if (document.hidden) {
      last = 0;
      requestAnimationFrame(tick);
      return;
    }
    if (last) deltas.push(now - last);
    last = now;
    if (deltas.length < 90) {
      requestAnimationFrame(tick);
      return;
    }
    deltas.sort((a, b) => a - b);
    if (deltas[deltas.length >> 1] > SLOW_FRAME_MS) goLite();
  };
  requestAnimationFrame(tick);
}

export function initQuality() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // after first paint, so the check never delays the page appearing
  setTimeout(() => {
    if (softwareRendered()) goLite();
    else setTimeout(sampleFrames, 1200);
  }, 0);
}
