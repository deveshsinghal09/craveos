const seg = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const smooth = (x: number) => x * x * (3 - 2 * x);
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3);
export function frameAt(s: number, intro: number) {
  if (!s) return ["a", intro] as const;
  if (s < 0.55)
    return ["b", s < 0.3 ? (s / 0.3) * 50 : 105 - 55 * (1 - seg(s, 0.3, 0.4)) ** 3] as const;
  return ["c", 82 * seg(s, 0.55, 0.75)] as const;
}
export function mountFilm(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>(".ember")!,
    canvas = stage.querySelector("canvas")!,
    ctx = canvas.getContext("2d")!;
  const get = (name: string) => stage.querySelector<HTMLElement>("." + name)!;
  const plate = get("plate"),
    first = get("introFilm"),
    second = get("buildFilm"),
    third = get("menuFilm"),
    title = get("filmTitle");
  const labels = stage.querySelectorAll<HTMLElement>(".layerName"),
    buttons = stage.querySelectorAll<HTMLButtonElement>(".filmNav button");
  const media = matchMedia("(prefers-reduced-motion:reduce)");
  let finished = media.matches,
    start = 0,
    raf = 0,
    disposed = false,
    last = 0;
  const images = new Map<string, HTMLImageElement>();
  function schedule() {
    if (!disposed && !raf) raf = requestAnimationFrame(render);
  }
  function load(key: string) {
    let img = images.get(key);
    if (!img) {
      img = new Image();
      img.onload = schedule;
      img.src = "/ember/" + key + ".webp";
      if (images.size >= 22) images.delete(images.keys().next().value!);
    } else images.delete(key);
    images.set(key, img);
    return img.complete && img.naturalWidth ? img : null;
  }
  function render(now: number) {
    raf = 0;
    const w = stage.clientWidth,
      h = stage.clientHeight,
      phone = w <= 820 && h > w,
      u = Math.min(w / 1440, h / 810),
      d = Math.min(devicePixelRatio, 1.6);
    const box = root.getBoundingClientRect(),
      s = seg(-box.top, 0, box.height - h);
    if (s > 0 || media.matches) finished = true;
    root.toggleAttribute("data-active", box.bottom >= h - 1);
    if (box.bottom <= 0 || box.top > h) return;
    if (!finished && !start && load("a0")) start = now;

    const intro = finished ? 105 : start ? Math.min(105, (now - start) / 40) : 0;
    if (intro < 105 && start) schedule();
    const [clip, t] = frameAt(s, intro);
    const k = ease(seg(s, 0.02, 0.14)),
      land = ease(seg(s, 0.75, 0.85));
    const pw = phone ? w * 1.04 : 1440 * u,
      ph = (pw * 9) / 16,
      px = (w - pw) / 2,
      py = phone ? (third.offsetTop + third.offsetHeight + 24 + h - 70 - ph) / 2 : (h - ph) / 2;
    Object.assign(plate.style, {
      width: pw + "px",
      height: ph + "px",
      left: px + "px",
      top: py + "px",
      opacity: String(smooth(seg(s, 0.765, 0.845))),
    });
    // Leave room for the masthead during the floating part of the drop.
    const hover = 1 - smooth(seg(intro, 30, 78));
    const opening = 1 - k;
    const width = phone
      ? Math.min(w * 2.2, h * (1.2 + 0.52 * k - 0.22 * hover))
      : (1477 + opening * (390 - 465 * hover)) * u;
    const fw = width + ((0.151 * pw) / 0.346 - width) * land,
      fh = (fw * 9) / 16;
    const x0 = phone
      ? w * (0.5 - 0.115 * k) - 0.485 * width
      : w / 2 + (-16 + 286 * opening) * u - (0.492 - 0.012 * k) * width;
    const y0 = phone
      ? h * (0.32 + 0.21 * k + 0.045 * hover) - (width * 9) / 32
      : h / 2 + (-374 + opening * (-143 + 172 * hover)) * u;
    const x = x0 * (1 - land) + (px + pw * 0.4155 - 0.493 * fw) * land,
      y = y0 * (1 - land) + (py + ph * 0.808 - 0.833 * fh) * land;
    // Clip C ends at frame 82 so the sauce never fades off during landing.
    const index = Math.floor(t),
      end = clip === "c" ? 82 : 105;
    const img = load(clip + index),
      next = index < end ? load(clip + (index + 1)) : null;
    const seam = clip !== "a" && t < 12.5 ? load(clip === "b" ? "a105" : "b105") : null;
    const dir = s < last ? -1 : 1;
    if (s !== last || intro < 105)
      for (let i = 1; i <= 5; i++) {
        const n = index + dir * i;
        if (n >= 0 && n <= end) load(clip + n);
      }
    last = s;
    if (img) {
      if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
        canvas.width = Math.round(w * d);
        canvas.height = Math.round(h * d);
      }
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      function draw(image: HTMLImageElement, alpha: number) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(image, x, y, fw, fh);
        if (y > 0) ctx.drawImage(image, 0, 0, image.naturalWidth, 2, x, 0, fw, y + 1);
      }
      draw(img, 1);
      if (next) draw(next, t - index);
      if (seam) draw(seam, 1 - smooth(t / 12.5));
      ctx.globalAlpha = 1;
      if (land > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-in";
        ctx.translate(x + 0.493 * fw, y + 0.53 * fh);
        ctx.scale(0.2 * fw, 0.36 * fh);
        const mask = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        mask.addColorStop(0.86, "black");
        mask.addColorStop(1, "rgba(0,0,0," + (1 - land) + ")");
        ctx.fillStyle = mask;
        ctx.fillRect(-20, -20, 40, 40);
        ctx.restore();
      }
      stage.classList.add("loaded");
    }
    function fade(el: HTMLElement, value: number) {
      el.style.opacity = String(value);
      el.inert = value < 0.45;
    }
    fade(first, 1 - smooth(seg(s, 0.02, 0.085)));
    first.style.transform = "translateY(" + -60 * u * seg(s, 0, 0.1) + "px)";
    fade(second, smooth(seg(s, 0.06, 0.12)) * (1 - smooth(seg(s, 0.6, 0.72))));
    title.style.transform = "translateY(" + -ease(seg(s, 0.6, 0.72)) * 0.28 * h + "px)";
    fade(third, smooth(seg(s, 0.815, 0.89)));
    labels.forEach((label, i) => {
      const show =
        smooth(seg(s, 0.36 + i * 0.012, 0.4 + i * 0.012)) * (1 - smooth(seg(s, 0.555, 0.585)));
      label.style.opacity = String(show);
      const left = phone
        ? x + fw * [0.612, 0.595, 0.617, 0.598][i]! + 7
        : w / 2 + ([874, 866, 898, 866][i]! - 720) * u;
      label.style.left = left + "px";
      label.style.top =
        (phone
          ? y + fh * [0.232, 0.357, 0.598, 0.71][i]!
          : h / 2 + ([239, 335, 531, 623][i]! - 405) * u) + "px";
      label.style.setProperty(
        "--lineWidth",
        Math.max(6, (phone ? 0.655 * w : w / 2 + 325 * u) - left) + "px",
      );
      label.style.setProperty("--show", String(0.2 + 0.8 * show));
    });
    buttons.forEach((btn, i) =>
      btn.setAttribute("aria-pressed", String(i === (s < 0.08 ? 0 : s < 0.8 ? 1 : 2))),
    );
  }
  schedule();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  media.addEventListener("change", schedule);
  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    media.removeEventListener("change", schedule);
    images.clear();
  };
}
