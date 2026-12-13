import { useEffect, useRef } from "react";

// A 640 x 380 drawing for each side. Tones become radii in the scanline pass.
// A path starts outside the frame so the wrist continues beyond the page edge.
function paint(right: boolean, open: boolean) {
  const surface = document.createElement("canvas");
  surface.width = 640;
  surface.height = 380;
  const ctx = surface.getContext("2d")!;
  function shape(
    path: string,
    y: number,
    h: number,
    tones = [56, 161, 84, 12],
    angle = 0,
  ) {
    const grad = ctx.createLinearGradient(0, y, angle, y + h);
    tones.forEach((t, i) =>
      grad.addColorStop(
        i / (tones.length - 1),
        "rgb(" + t + " " + t + " " + t + ")",
      ),
    );
    ctx.fillStyle = grad;
    ctx.fill(new Path2D(path));
  }
  const crease = (d: string, w = 2, c = 40) => {
    ctx.lineWidth = w;
    ctx.strokeStyle = "rgb(" + c + " " + c + " " + c + ")";
    ctx.stroke(new Path2D(d));
  };
  if (!right) {
    shape(
      "M-20 110 Q82 132 162 107 C198 94 237 64 289 67 Q326 67 352 78 L411 102 Q446 114 480 116 L548 119 C577 119 604 122 613 136 Q620 150 596 155 C565 161 540 155 514 157 Q487 160 459 157 L386 154 Q365 167 350 188 C317 219 306 239 258 239 C192 234 162 216 119 223 L-20 247Z",
      58,
      182,
      [30, 171, 117, 61, 6],
      -13,
    );
    shape(
      "M207 179 C247 188 277 161 314 164 Q345 169 343 201 L335 239 Q315 263 303 285 C289 299 275 290 276 272 L290 235 L284 219 Q241 238 211 223 Z",
      175,
      110,
      [88, 118, 12, 62],
    );
    shape(
      "M249 166 Q287 143 332 160 L372 197 Q382 212 366 233 L335 277 Q324 301 304 296 Q289 285 302 262 L321 224 L298 212 L260 212 Z",
      156,
      142,
      [61, 138, 48, 92, 10],
    );
    shape(
      "M289 137 Q319 119 357 140 L420 183 Q438 195 431 212 L403 248 C392 267 373 281 363 272 C350 263 356 246 367 231 L379 211 L336 196 Q302 192 291 180Z",
      130,
      152,
      [133, 155, 52, 112, 18],
    );
    shape(
      "M178 155 Q191 135 234 150 L289 175 Q326 183 356 203 C380 213 403 228 425 231 Q467 236 468 254 C464 273 435 276 408 268 L355 250 C326 246 307 238 280 228 C230 214 219 236 173 220 Z",
      146,
      126,
      [102, 170, 106, 42, 14],
    );
    if (open)
      shape(
        "M221 172 Q290 134 342 170 L437 204 Q486 221 528 222 Q562 227 553 244 Q543 263 473 251 L402 239 L311 215 Z",
        160,
        104,
      );
    crease(
      "M269 86 Q312 94 358 118 M228 109 Q262 106 307 137 M374 149 Q388 134 405 140 M457 123 Q448 135 459 151 M468 131 L465 148 M538 128 L535 149 M195 188 Q240 204 265 202 M349 212 Q342 228 347 235 M361 218 L356 235 M311 252 L325 258 M141 132 Q165 143 153 193",
      3,
      68,
    );
    crease(
      "M562 132 Q580 122 601 135 L604 143 L567 143 Z M285 168 Q326 179 342 201 M31 155 Q132 162 213 122",
      4,
      183,
    );
  } else {
    shape(
      "M-10 165 Q99 185 163 172 L238 140 Q287 123 320 128 L376 143 Q416 150 467 177 L530 200 C557 208 561 234 537 240 Q514 245 475 234 L418 222 Q380 264 336 277 Q302 293 248 288 L175 282 Q113 282 -10 316Z",
      130,
      183,
      [60, 175, 56, 15, 76],
      15,
    );
    shape(
      "M263 202 Q322 198 365 209 L435 231 Q476 242 509 260 Q530 280 511 290 C489 301 436 273 403 269 Q354 299 310 294 L259 284 Z",
      208,
      87,
      [168, 76, 27, 9],
    );
    shape(
      "M234 174 Q296 144 357 162 L431 184 Q471 192 493 206 L548 232 C574 245 567 266 545 269 Q526 272 477 253 L422 238 L372 253 L307 255 Z",
      157,
      115,
      [110, 195, 110, 28, 5],
    );
    shape(
      "M201 180 Q233 128 319 140 L387 143 Q419 143 454 135 L530 123 Q556 117 590 113 C612 110 628 117 623 129 C616 146 592 154 571 158 L515 171 Q496 181 459 183 L412 197 L369 220 L302 238 Z",
      117,
      130,
      [45, 191, 128, 58, 32],
      -7,
    );
    shape(
      "M128 185 Q190 169 211 148 C231 128 260 110 282 95 L328 61 C348 44 384 43 385 64 Q385 82 358 102 L331 130 C322 148 343 152 362 153 Q401 160 408 189 Q401 214 371 220 Q334 262 288 270 Q239 276 185 255 L130 252 Z",
      47,
      236,
      [51, 172, 78, 185, 94, 39],
    );
    if (open)
      shape(
        "M305 160 Q379 148 458 172 L550 193 Q603 196 591 218 Q581 235 522 231 L420 216 L319 228 Z",
        145,
        95,
      );
    crease(
      "M233 154 Q290 149 319 203 Q333 236 373 236 M273 130 Q330 174 369 167 M325 255 Q382 222 401 184 M454 149 Q446 161 454 178 M469 155 L467 171 M527 135 L530 156 M315 82 Q329 95 342 92 M398 250 Q413 253 420 242 M446 206 L439 225 M486 253 L491 238 M178 207 Q171 234 184 254",
      3,
      51,
    );
    crease(
      "M235 184 Q281 179 301 219 M379 177 Q407 165 439 159 M558 134 Q598 118 606 127 M43 215 Q110 209 164 223",
      5,
      165,
    );
  }
  return ctx.getImageData(0, 0, 640, 380).data;
}
const fract = (v: number) => v - Math.floor(v);
export function Hands() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const tiles = [false, true].map((r) => [paint(r, false), paint(r, true)]);
    let frame = 0,
      density = 0,
      w = 0,
      h = 0,
      last = 0,
      reach = 0,
      target = 0,
      visible = true;
    function draw(ms: number) {
      const t = reduce.matches ? 0 : ms / 1000;
      // Bound the backing surface on large, high-density screens.
      const ratio = Math.min(
        2,
        devicePixelRatio || 1,
        Math.sqrt(
          2400000 / Math.max(1, canvas.clientWidth * canvas.clientHeight),
        ),
      );
      if (visible && !document.hidden && !reduce.matches)
        frame = requestAnimationFrame(draw);
      if (ms && ms - last < (w < 750 ? 40 : 30)) return;
      last = ms;
      if (
        canvas.clientWidth !== w ||
        canvas.clientHeight !== h ||
        density !== ratio
      ) {
        density = ratio;
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        canvas.width = w * ratio;
        canvas.height = h * ratio;
      }
      if (!w) return;
      const landscape = window.innerHeight <= 540 && window.innerWidth >= 500,
        mobile = w < 750 && !landscape,
        span = mobile
          ? w * 0.47
          : Math.min((w - 230) * 0.5, w * 0.409, landscape ? 310 : 1000),
        scale = span / 640;
      const step = Math.max(2.05, span / 141),
        pitch = step * 1.51;
      reach += ((reduce.matches ? 0 : target) - reach) * 0.075;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const side of [0, 1]) {
        const phase = (t * Math.PI) / 10 + side * Math.PI;
        const ripple = Math.sin(phase);
        const pose = reduce.matches
          ? 0
          : Math.max(0, Math.min(1, Math.sin(t * 0.57 + side * 1.6) * 3 - 1.9));
        ctx.save();
        ctx.translate(
          side ? w : 0,
          h / 2 + scale * (ripple * 8 + (side ? 10 : -7)),
        );
        ctx.scale(side ? -1 : 1, 1);
        ctx.rotate((side ? -0.06 : 0.075) + ripple * 0.018);
        ctx.translate(
          -scale * (15 - 10 * Math.sin(t * 0.7) - reach * 25),
          -scale * 178,
        );
        ctx.fillStyle = "#0d0d0d";
        ctx.beginPath();
        for (let j = 0; j * pitch < 380 * scale; j++) {
          const y = j * pitch;
          const line = fract(Math.sin(j * 82.2) * 6754.4);
          for (let i = 0; i * step < span; i++) {
            const x = i * step;
            const hash = fract(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453);
            const seed = 0.55 * hash + 0.45 * line;
            const p = (Math.floor(y / scale) * 640 + Math.floor(x / scale)) * 4;
            const tile = tiles[side][Number(pose > seed)];
            if (!tile[p + 3]) continue;
            const glitch =
              Math.abs(pose - seed) < 0.045 && pose > 0 && pose < 1;
            const rad =
              (step *
                0.536 *
                Math.round(
                  Math.max(0.12, 1 - tile[p] / 217 + 0.17 * (hash - 0.5)) * 6,
                )) /
              6;
            const dx = x + (glitch ? (line - 0.5) * 22 : 0);
            ctx.moveTo(dx + rad, y);
            ctx.arc(dx, y, rad, 0, 2 * Math.PI);
          }
        }
        ctx.fill();
        ctx.restore();
      }
    }
    const follow = (event: PointerEvent) => {
      target = Math.max(
        0,
        1 - 2 * Math.abs(event.clientX / window.innerWidth - 0.5),
      );
    };
    const reset = () => {
      target = 0;
    };
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerleave", reset);
    const restart = () => {
      cancelAnimationFrame(frame);
      draw(0);
    };
    const screen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) restart();
      else cancelAnimationFrame(frame);
    });
    screen.observe(canvas);
    const observer = new ResizeObserver(restart);
    observer.observe(canvas);
    document.addEventListener("visibilitychange", restart);
    reduce.addEventListener("change", restart);
    restart();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", restart);
      screen.disconnect();
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerleave", reset);
      cancelAnimationFrame(frame);
      reduce.removeEventListener("change", restart);
    };
  }, []);
  return <canvas className="hands" aria-hidden="true" ref={ref} />;
}
