(() => {
  // web/astro-scene.js
  var TAU = Math.PI * 2;
  var limit = (x) => Math.max(0, Math.min(1, x));
  var ease = (a, b, x) => {
    const p = limit((x - a) / (b - a));
    return p * p * (3 - 2 * p);
  };
  var tone = (rgb, opacity) => `rgba(${rgb.join(",")},${limit(opacity)})`;
  var materials = {
    helix: "helix.webp",
    galaxy: "m83.webp",
    carina: "carina.webp",
    hole: "black-hole.jpg"
  };
  var skyTints = {
    listener: { ground: [3, 7, 18], shade: [3, 8, 22], cool: [47, 83, 166], warm: [175, 122, 150] },
    navigator: { ground: [13, 9, 18], shade: [14, 9, 19], cool: [121, 75, 128], warm: [216, 126, 80] },
    weaver: { ground: [7, 15, 15], shade: [7, 16, 16], cool: [66, 122, 110], warm: [209, 157, 87] }
  };
  var sources;
  function randomFrom(seed) {
    return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  }
  function prepareSky(base) {
    if (sources?.base === base) return;
    sources = { base, plates: {} };
    const { plates } = sources;
    for (const [name, file] of Object.entries(materials)) {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = new URL(file, base).href;
      image.decode().then(() => {
        plates[name] = image;
      }, () => {
      });
    }
    const film = document.createElement("video");
    film.crossOrigin = "anonymous";
    film.preload = "none";
    film.muted = true;
    film.playsInline = true;
    film.loop = true;
    film.src = new URL("black-hole.mp4", base).href;
    sources.film = film;
  }
  function glow(ctx, x, y, radius, rgb, alpha) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, tone(rgb, alpha));
    gradient.addColorStop(0.23, tone(rgb, alpha * 0.43));
    gradient.addColorStop(1, tone(rgb, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function stamp(ctx, image, x, y, width, angle, opacity) {
    if (!image || opacity < 2e-3) return;
    const height = width * (image.naturalHeight || image.videoHeight || image.height) / (image.naturalWidth || image.videoWidth || image.width);
    if (!height) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha *= opacity;
    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    ctx.restore();
  }
  var farStars = (() => {
    const rnd = randomFrom(34212);
    return Array.from({ length: 260 }, (_, i) => [rnd(), rnd(), rnd() ** 2, rnd() * TAU, i % 7 === 0]);
  })();
  var nearStars = (() => {
    const rnd = randomFrom(95132);
    return Array.from({ length: 135 }, () => [rnd(), rnd(), rnd(), rnd() * TAU]);
  })();
  function starDepth(ctx, width, height, time, push, light) {
    for (const [x, y, size, phase, warm] of farStars) {
      const depth = 0.15 + size * 0.85;
      const dx = (x - 0.56) * width * (1 + depth * push * 0.32) + width * 0.56;
      const dy = (y + time * 5e-4 * depth) % 1 * height + (y - 0.48) * height * push * depth * 0.2;
      const alpha = (0.15 + size * 0.59) * (0.67 + 0.33 * Math.sin(phase + time * (1 + size * 2)) ** 2);
      ctx.fillStyle = tone(light ? [48, 67, 94] : warm ? [250, 211, 161] : [206, 225, 249], alpha * (light ? 0.52 : 1));
      const radius = (0.39 + 1.35 * size) * (1 + push * depth * 0.27);
      ctx.fillRect(dx, dy, radius, radius);
    }
  }
  var streamParticles = (() => {
    const rnd = randomFrom(9042);
    return Array.from({ length: 110 }, () => [rnd(), rnd(), rnd(), rnd()]);
  })();
  function lensScatter(ctx, x, y, scale, rgb, alpha) {
    if (alpha < 2e-3) return;
    glow(ctx, x, y, scale * 0.26, rgb, alpha);
    const line = ctx.createLinearGradient(x - scale * 0.7, y, x + scale * 0.7, y);
    line.addColorStop(0, tone(rgb, 0));
    line.addColorStop(0.46, tone(rgb, alpha * 0.32));
    line.addColorStop(0.5, tone(rgb, alpha * 0.77));
    line.addColorStop(0.54, tone(rgb, alpha * 0.32));
    line.addColorStop(1, tone(rgb, 0));
    ctx.fillStyle = line;
    const width = Math.max(15e-4, scale * 4e-3);
    ctx.fillRect(x - scale * 0.7, y - width, scale * 1.4, width * 2);
  }
  function foregroundSky(ctx, role, width, height, time, landing, light) {
    const { cool, warm } = skyTints[role];
    const unit = Math.min(width, height);
    const breath = 0.5 + Math.sin(time * 0.37) * 0.5;
    if (!light) {
      glow(ctx, width * 0.105, height * 0.73, unit * 0.32, cool, (0.026 + 0.019 * breath) * landing);
      glow(ctx, width * (0.79 + Math.sin(time * 0.19) * 0.049), height * 0.3, unit * 0.7, cool, 0.043 + 0.046 * breath);
      glow(ctx, width * 0.94, height * 0.67, unit * 0.51, warm, 0.026 + 0.039 * (1 - breath));
    }
    for (const [index, [u, v, depth, phase]] of nearStars.entries()) {
      const onLeft = index < 84;
      const speed = 64e-5 + depth * 136e-5;
      const x = onLeft ? (0.012 + u * 0.183) * width : (0.51 + u * 0.51) * width;
      const y = (v + time * speed) % 1 * height;
      const twinkle = 0.56 + 0.44 * Math.sin(phase + time * (1 + depth * 0.52)) ** 5;
      const alpha = (0.2 + depth * 0.37) * twinkle * (onLeft ? (0.4 + 0.5 * Math.min(1, y / height * 1.4)) * landing : 0.73);
      const star = light ? [53, 73, 105] : index % 6 ? [190, 215, 238] : warm;
      const size = (0.56 + depth ** 3 * 1.19) * Math.max(0.85, unit / 900);
      ctx.fillStyle = tone(star, alpha * (light ? 0.65 : 1));
      ctx.fillRect(x + Math.sin(phase + time * 0.42) * (1.4 + depth * 3.8), y, size, size);
    }
    const cycle = (time + 3.5) % 15;
    const crossing = ease(6.1, 7.3, cycle);
    const brightness = ease(6.1, 6.38, cycle) * (1 - ease(6.72, 7.3, cycle));
    if (brightness > 2e-3) {
      const x = width * (0.88 - crossing * 0.31);
      const y = height * (0.73 + crossing * 0.095);
      const length = unit * 0.115;
      const trail = ctx.createLinearGradient(x, y, x + length, y - length * 0.22);
      trail.addColorStop(0, tone(light ? [61, 82, 104] : [202, 225, 247], brightness * 0.69));
      trail.addColorStop(1, tone(cool, 0));
      ctx.strokeStyle = trail;
      ctx.lineWidth = Math.max(0.6, unit * 9e-4);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + length, y - length * 0.22);
      ctx.stroke();
    }
  }
  function irisScene(ctx, plates, time, progress, landing, light) {
    const opening = ease(0.04, 0.54, progress);
    const aperture = 0.01 + opening * (0.62 + 0.012 * Math.sin(time * 1.05));
    const tint2 = light ? [53, 101, 164] : [120, 170, 226];
    const eye = new Path2D();
    eye.moveTo(-1.38, -0.04);
    eye.bezierCurveTo(-0.55, -aperture * 1.56, 0.49, -aperture * 1.52, 1.38, 0.035);
    eye.bezierCurveTo(0.56, aperture * 1.38, -0.52, aperture * 1.49, -1.38, -0.04);
    eye.closePath();
    ctx.save();
    ctx.rotate(-0.12 + 0.17 * landing);
    glow(ctx, 0, -0.04, 1.52, tint2, 0.21 * opening);
    ctx.save();
    ctx.clip(eye);
    ctx.fillStyle = light ? "#15233399" : "#061126b0";
    ctx.fillRect(-1.5, -1, 3, 2);
    ctx.globalCompositeOperation = "screen";
    stamp(ctx, plates.helix, 0.035, -0.06, 2.25, -0.37 + time * 0.019, 0.96);
    stamp(ctx, plates.galaxy, -0.065, -0.03, 1.77, -0.31 - time * 0.045, 0.94);
    const lightAngle = time * 0.24;
    glow(ctx, Math.cos(lightAngle) * 0.64, Math.sin(lightAngle) * 0.36, 0.68, [86, 145, 230], 0.11 * opening);
    glow(ctx, -Math.cos(lightAngle) * 0.62, -Math.sin(lightAngle) * 0.3, 0.5, [236, 121, 101], 0.07 * opening);
    for (const [index, [seed, band, life, color]] of streamParticles.entries()) {
      const radius = 0.23 + band * 0.95;
      const angle = seed * TAU + Math.log(radius) * 2.26 + time * (0.048 + 0.04 * (1 - band));
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius * 0.7;
      ctx.fillStyle = tone(index % 5 ? tint2 : [255, 188, 137], (0.22 + color * 0.46) * (0.44 + 0.56 * Math.sin(time * 2 + life * 6) ** 2));
      const size = 14e-4 + life ** 2 * 42e-4;
      ctx.fillRect(x, y, size, size);
    }
    ctx.globalCompositeOperation = "source-over";
    const pupil = ctx.createRadialGradient(-0.016, -0.015, 0.08, 0, 0, 0.34);
    pupil.addColorStop(0, "#020409");
    pupil.addColorStop(0.42, "#03060deb");
    pupil.addColorStop(0.59, "#0610239e");
    pupil.addColorStop(1, "#060c1500");
    ctx.fillStyle = pupil;
    ctx.fillRect(-0.35, -0.35, 0.7, 0.7);
    lensScatter(ctx, -0.062, -0.046, 0.36, [190, 228, 255], opening * (0.63 - landing * 0.28));
    ctx.restore();
    const lid = ctx.createLinearGradient(-1.37, -0.08, 1.37, 0.09);
    lid.addColorStop(0, tone(tint2, 0));
    lid.addColorStop(0.24, tone(tint2, 0.28 + opening * 0.11));
    lid.addColorStop(0.59, tone(tint2, 0.07 + opening * 0.14));
    lid.addColorStop(0.88, tone(tint2, 0.32));
    lid.addColorStop(1, tone(tint2, 0));
    ctx.lineWidth = 3e-3 + 3e-3 * (1 - opening);
    ctx.strokeStyle = lid;
    ctx.stroke(eye);
    ctx.save();
    ctx.scale(1.026, 1.032);
    ctx.globalAlpha *= 0.27 * opening;
    ctx.lineWidth = 0.017;
    ctx.stroke(eye);
    ctx.restore();
    const blink = (time + 11) % 17;
    const nova = ease(3.6, 4.17, blink) * (1 - ease(4.2, 6.25, blink));
    lensScatter(ctx, 0.71, -0.36, 0.61, [160, 211, 255], 0.8 * nova * opening);
    if (nova > 2e-3) {
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = tone(tint2, nova * 0.29 / (1 + i));
        ctx.lineWidth = 2e-3 + i * 5e-4;
        ctx.beginPath();
        ctx.ellipse(
          0.71,
          -0.36,
          0.032 + Math.max(0, blink - 4) * (0.125 + i * 0.064),
          0.027 + Math.max(0, blink - 4) * (0.084 + i * 0.047),
          -0.28,
          0.14 + i * 0.3,
          5.4 + i * 0.48
        );
        ctx.stroke();
      }
    }
    const ember = (time + 1.8) % 13;
    lensScatter(
      ctx,
      -0.83,
      0.25,
      0.48,
      [252, 157, 113],
      opening * (0.14 * ease(9, 12, ember) + 0.74 * ease(1.6, 1.94, ember) * (1 - ease(1.95, 3.1, ember)))
    );
    ctx.restore();
  }
  function blackHoleScene(ctx, plates, film, time, progress, landing, light) {
    const ink = light ? [160, 92, 77] : [226, 162, 124];
    const pass = ease(0.16, 0.59, progress);
    const zoom = ease(0.28, 0.56, progress) * (1 - ease(0.61, 0.94, progress));
    ctx.save();
    ctx.rotate(-0.21 + 0.14 * landing);
    ctx.scale(1 + zoom * 0.56, 1 + zoom * 0.56);
    glow(ctx, 0.26, -0.08, 1.28, ink, 0.16);
    glow(ctx, 0, 0.02, 0.397, [0, 0, 0], 0.91);
    if (plates.hole && film?.readyState >= 2) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      stamp(ctx, film, 0, 0.02, 2.9, 0.02, 0.92);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      stamp(ctx, plates.hole, 0, 0.02, 2.9, 0.02, 0.98);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 8; i++) {
      const phase = time * (0.37 + i * 0.037) + i * 2.41;
      const orbit = 0.51 + i * 0.057;
      ctx.lineWidth = 17e-4 + i % 3 * 12e-4;
      ctx.strokeStyle = tone(
        i % 4 ? [252, 117, 58] : [255, 210, 153],
        (0.086 + 0.18 * Math.sin(phase * 0.6 + i) ** 2) * pass
      );
      ctx.beginPath();
      ctx.ellipse(0.02, 0.035, orbit, orbit * (0.208 + i * 6e-3), -0.1, phase, phase + 0.38 + i * 0.062);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    for (let index = 0; index < 5; index++) {
      ctx.lineWidth = 22e-4 + index * 3e-4;
      ctx.strokeStyle = tone(ink, (0.11 - index * 0.014) * pass * (0.8 - landing * 0.29));
      ctx.beginPath();
      ctx.ellipse(0.26, 0.03, 0.92 + index * 0.12, 0.37 + index * 0.076, -0.09, -0.91 + index * 0.1, 2.4);
      ctx.stroke();
    }
    const path = (time * 0.19 + 0.11) % 1;
    const beam = landing > 0.94 ? path : pass;
    for (let i = 0; i < 33; i++) {
      const p = beam - i * 5e-3;
      if (p < 0 || p > 0.998) continue;
      const angle = -1.72 + p * 3.86;
      const x = 0.18 + Math.cos(angle) * 1.13;
      const y = 0.15 + Math.sin(angle) * 0.4 - x * 0.1;
      const decay = (1 - i / 34) ** 2;
      if (!i) lensScatter(ctx, x, y, 0.4, ink, 0.81 * (1 - ease(0.94, 1, p)));
      ctx.fillStyle = tone(ink, decay * 0.74 * (1 - ease(0.96, 1, p)));
      const radius = 25e-4 + decay * 82e-4;
      ctx.fillRect(x - radius / 2, y - radius / 2, radius, radius);
    }
    const mx = -0.73 - time * 2e-3, my = -0.61;
    const lightSide = ctx.createRadialGradient(mx - 0.067, my - 0.056, 4e-3, mx, my, 0.108);
    lightSide.addColorStop(0, "#d8e9f1");
    lightSide.addColorStop(0.53, "#63849a");
    lightSide.addColorStop(1, "#050a12");
    ctx.fillStyle = lightSide;
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, 0.105, 0, TAU);
    ctx.clip();
    ctx.fillRect(mx - 0.11, my - 0.11, 0.22, 0.22);
    ctx.fillStyle = "#070e1b";
    ctx.beginPath();
    ctx.ellipse(mx + 0.031, my + 8e-3, 0.103, 0.111, -0.33, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }
  var panels = [
    [-0.71, -0.34, 0.27],
    [-0.32, -0.43, 0.32],
    [0.14, -0.39, 0.25],
    [0.62, -0.23, 0.47],
    [-0.64, -0.02, 0.37],
    [-0.3, 0.02, 0.53],
    [0.06, 0.03, 1],
    [0.43, 0.12, 0.62],
    [0.81, 0.21, 0.39],
    [-0.46, 0.29, 0.43],
    [-0.02, 0.41, 0.55],
    [0.33, 0.5, 0.59],
    [0.79, 0.63, 1.14]
  ];
  var rails = [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [6, 7], [7, 8], [3, 7], [1, 5], [2, 6], [4, 9], [9, 10], [10, 11], [11, 12], [6, 10], [7, 11], [8, 12]];
  function segment(ctx, a, b, size, paint) {
    ctx.strokeStyle = paint;
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  function moduleBody(ctx, node, power, rim, index) {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(-0.15 + index % 4 * 0.048);
    ctx.scale(node.scale, node.scale);
    const signal = tone(rim, 0.22 + power * 0.72);
    const material = ctx.createLinearGradient(-0.23, -0.13, 0.16, 0.15);
    material.addColorStop(0, "#7f827d");
    material.addColorStop(0.22, "#454c56");
    material.addColorStop(0.49, "#252c34");
    material.addColorStop(0.55, "#373c43");
    material.addColorStop(1, "#121518");
    if (index === 6 || index === 12) {
      const rack = ctx.createLinearGradient(-0.16, -0.1, 0.17, 0.17);
      rack.addColorStop(0, "#617678");
      rack.addColorStop(0.47, "#2b3d49");
      rack.addColorStop(1, "#111e28");
      ctx.fillStyle = rack;
      ctx.strokeStyle = "#708080";
      ctx.lineWidth = 3e-3;
      for (const direction of [-1, 1]) {
        ctx.save();
        ctx.scale(direction, 1);
        ctx.transform(1, 0.27, -0.47, 0.69, 0.1, 0.038);
        ctx.fillRect(0.043, -0.062, 0.224, 0.124);
        ctx.strokeRect(0.043, -0.062, 0.224, 0.124);
        for (let i = 0; i < 7; i++) ctx.strokeRect(0.049 + i * 0.031, -0.054, 0.024, 0.103);
        ctx.fillStyle = signal;
        ctx.fillRect(0.251, 0.045, 0.014, 8e-3);
        ctx.fillStyle = rack;
        ctx.restore();
      }
    }
    const levels = [
      ["#0a0c12", 0.073, 0.202],
      ["#252630", 0.045, 0.198],
      [material, 0.01, 0.183],
      ["#22252e", -0.023, 0.142]
    ];
    for (const [surface, depth, w] of levels) {
      ctx.fillStyle = surface;
      ctx.strokeStyle = tone(rim, 0.14 + power * 0.21);
      ctx.lineWidth = 5e-3;
      ctx.beginPath();
      ctx.moveTo(-w, depth + 0.012);
      ctx.lineTo(-w * 0.57, depth - 0.061);
      ctx.lineTo(w * 0.42, depth - 0.056);
      ctx.lineTo(w, depth - 9e-3);
      ctx.lineTo(w * 0.56, depth + 0.048);
      ctx.lineTo(-w * 0.44, depth + 0.057);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#111820";
    ctx.fillRect(-0.105, -0.025, 0.198, 0.033);
    ctx.fillStyle = signal;
    for (let i = 0; i < 7; i++) ctx.fillRect(-0.09 + i * 0.028, 0.107, 0.014, 4e-3);
    for (let i = 0; i < 5; i++) ctx.fillRect(-0.087 + i * 0.036, -0.014, 0.022, 4e-3);
    glow(ctx, 0.037, -0.019, 0.095, rim, power * 0.48);
    if (index === 6 || index === 12) {
      ctx.save();
      ctx.translate(0, -0.091);
      const skin = ctx.createLinearGradient(-0.15, -0.11, 0.12, 0.1);
      skin.addColorStop(0, "#b4a091");
      skin.addColorStop(0.44, "#576474");
      skin.addColorStop(1, "#1b232d");
      ctx.strokeStyle = "#79808d";
      ctx.lineWidth = 0.014;
      ctx.beginPath();
      ctx.moveTo(-0.074, 0.067);
      ctx.lineTo(-0.035, -0.056);
      ctx.lineTo(0.071, 0.063);
      ctx.stroke();
      ctx.rotate(index === 6 ? -0.42 : 0.14);
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(0, -0.052, 0.127, 0.064, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = tone(rim, 0.4);
      ctx.lineWidth = 6e-3;
      ctx.stroke();
      ctx.strokeStyle = "#22282e";
      ctx.lineWidth = 3e-3;
      ctx.beginPath();
      for (let i = 1; i <= 7; i++) {
        const offset = (i - 4) * 0.027;
        ctx.moveTo(offset, -0.106);
        ctx.quadraticCurveTo(offset * 0.61, -0.049, offset, -3e-3);
      }
      ctx.stroke();
      ctx.strokeStyle = "#aba497";
      ctx.lineWidth = 45e-4;
      ctx.beginPath();
      ctx.moveTo(-0.026, -0.013);
      ctx.lineTo(0.019, -0.11);
      ctx.lineTo(0.083, -0.043);
      ctx.stroke();
      ctx.fillStyle = signal;
      ctx.fillRect(0.012, -0.116, 0.014, 0.011);
      glow(ctx, 0.01, -0.052, 0.06, rim, power * 0.67);
      ctx.restore();
    }
    ctx.restore();
  }
  function yardScene(ctx, plates, time, progress, landing, light) {
    const rim = light ? [162, 123, 72] : [220, 175, 107];
    const backlight = [0.74, -0.8];
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    stamp(ctx, plates.carina, 0.24, -0.06, 3.71, -0.06 + 0.025 * Math.sin(time * 0.12), 0.96);
    lensScatter(ctx, backlight[0], backlight[1], 1.5, rim, 0.64 + 0.12 * Math.sin(time * 0.83));
    ctx.restore();
    const grid = panels.map(([x, y, scale], i) => {
      const set = ease(0.06 + i * 0.025, 0.44 + i * 0.022, progress);
      const drift = Math.sin(time * 0.24 + y) * scale * 0.044;
      return { x: x * (1 + (1 - set) * 0.55) + drift, y: y + (1 - set) * (i % 3 - 1.6) * 0.47 + drift * 0.28, scale, set };
    });
    const flow = ease(0.39, 0.82, progress);
    const outage = (time + 2) % 18;
    for (const [i, [from, to]] of rails.entries()) {
      const a = grid[from], b = grid[to];
      const joining = Math.min(a.set, b.set);
      const offset = 0.025 + 0.02 * (a.scale + b.scale);
      const dim = from === 5 || to === 5 ? 1 - 0.91 * ease(5.5, 6, outage) * (1 - ease(7.7, 8.3, outage)) : 1;
      ctx.save();
      ctx.globalAlpha *= joining;
      const underside = { x: a.x, y: a.y + offset * 0.48 };
      const undersideEnd = { x: b.x, y: b.y + offset * 0.48 };
      segment(ctx, underside, undersideEnd, 0.017, "#0c0e11");
      segment(ctx, a, b, 0.021 * Math.min(a.scale, b.scale), "#20242b");
      for (let joint = 1; joint <= 5; joint++) {
        const p = joint / 6;
        const x = a.x + (b.x - a.x) * p, y = a.y + (b.y - a.y) * p;
        segment(ctx, { x, y }, { x: x + (b.x - a.x) * 0.068, y: y + (b.y - a.y) * 0.068 + offset * 0.48 }, 35e-4, "#69717a");
      }
      segment(ctx, a, b, 6e-3, tone(rim, (0.19 + 0.43 * flow) * dim));
      const travel = progress >= 1 ? (time * 0.51 + i * 0.143) % 1 : limit(flow * 1.8 - 0.041 * i);
      if (dim > 0.35 && travel > 0.02 && travel < 0.98) {
        const x = a.x + (b.x - a.x) * travel, y = a.y + (b.y - a.y) * travel;
        glow(ctx, x, y, 0.036, rim, 0.7);
      }
      ctx.restore();
    }
    for (const [i, node] of grid.entries()) {
      const pulse = 0.4 + 0.55 * (0.5 + 0.5 * Math.sin(time * 1.6 - i * 0.72)) ** 5;
      const power = flow * pulse * (i === 5 ? 1 - ease(5.5, 6, outage) * (1 - ease(7.7, 8.3, outage)) : 1);
      ctx.save();
      ctx.globalAlpha *= ease(0.02, 0.34, node.set) * (0.56 + 0.41 * node.scale / 1.14);
      moduleBody(ctx, node, power, rim, i);
      ctx.restore();
      if (progress < 0.87 && node.set > 0.85 && node.set < 0.997)
        lensScatter(ctx, node.x, node.y, 0.33, rim, (1 - node.set) * 3);
    }
    const dust = tone(rim, 0.38 - landing * 0.12);
    ctx.fillStyle = dust;
    for (const [seed, lane, size, speed] of streamParticles.slice(0, 56)) {
      const x = ((seed + time * (5e-3 + speed * 0.025)) % 1 - 0.5) * 2.72;
      const y = (lane - 0.5) * 1.8 + 0.09 * Math.sin(x * 3 + time * speed);
      ctx.fillRect(x, y, 1e-3 + size * 4e-3, 1e-3 + size * 3e-3);
    }
    const service = (time * 0.068 + 0.06) % 1;
    const flyby = ease(0.03, 0.16, service) * (1 - ease(0.77, 0.97, service)) * flow;
    if (flyby > 2e-3) {
      const x = -0.85 + service * 2, y = 0.54 - service * 0.85 + Math.sin(service * Math.PI) * 0.11;
      glow(ctx, x + 0.022, y - 6e-3, 0.057, [124, 204, 231], flyby * 0.58);
      glow(ctx, x - 0.018, y + 1e-3, 0.039, rim, flyby * 0.61);
      ctx.fillStyle = tone([213, 226, 228], flyby * 0.91);
      ctx.fillRect(x - 8e-3, y - 3e-3, 0.019, 6e-3);
    }
  }
  function paintSky(ctx, role, width, height, time, progress, light, motion = true) {
    const plates = sources?.plates ?? {};
    const film = sources?.film;
    if (role === "navigator" && film) {
      if (motion && film.paused && !document.hidden) void film.play().catch(() => {
      });
      if (!motion && !film.paused) film.pause();
    }
    const land = ease(0.56, 0.91, progress);
    const shotWeight = ease(0.02, 0.18, progress);
    const unit = Math.min(width, height);
    const target = role === "listener" ? 0.86 : role === "navigator" ? 0.89 : 0.8;
    const x = width * (0.53 + (target - 0.53) * land);
    const y = height * (0.43 + (role === "weaver" ? 0.22 : role === "navigator" ? -0.16 : -0.025) * land);
    const push = ease(0.21, 0.6, progress) * (1 - ease(0.63, 0.94, progress));
    ctx.fillStyle = tone(skyTints[role].ground, 1);
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.globalAlpha = shotWeight;
    const atmosphere = role === "weaver" ? plates.carina : plates.galaxy;
    ctx.globalCompositeOperation = "screen";
    stamp(
      ctx,
      atmosphere,
      width * 0.71 + Math.sin(time * 0.07) * unit * 0.034,
      height * 0.42,
      Math.max(width, height * 1.56) * 1.27,
      role === "weaver" ? -0.16 : -0.34,
      role === "weaver" ? 0.37 : 0.18
    );
    ctx.globalCompositeOperation = "source-over";
    starDepth(ctx, width, height, time, push, light);
    ctx.translate(x, y);
    const scale = unit * (0.39 + land * 0.2 + push * 0.21);
    ctx.scale(scale, scale);
    if (role === "listener") irisScene(ctx, plates, time, progress, land, light);
    else if (role === "navigator") blackHoleScene(ctx, plates, motion ? film : null, time, progress, land, light);
    else yardScene(ctx, plates, time, progress, land, light);
    ctx.restore();
    const wash = ctx.createLinearGradient(0, 0, width, 0);
    const night = skyTints[role].shade;
    wash.addColorStop(0, tone(night, 0.77 * land));
    wash.addColorStop(0.49, tone(night, 0.57 * land));
    wash.addColorStop(0.82, tone(night, 0.02));
    wash.addColorStop(1, tone(night, 0.12));
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, width, height);
    if (light) {
      const veil = ctx.createLinearGradient(0, 0, width, 0);
      veil.addColorStop(0, "#eef2f7e8");
      veil.addColorStop(0.55, "#e4edf6c4");
      veil.addColorStop(0.77, "#dce5f18f");
      veil.addColorStop(1, "#cee3f164");
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, width, height);
    }
    foregroundSky(ctx, role, width, height, time, land, light);
    if (progress < 1) {
      ctx.fillStyle = tone([246, 247, 246], 1 - ease(0, 0.15, progress));
      ctx.fillRect(0, 0, width, height);
    }
  }
  function pauseSkyFilm() {
    sources?.film?.pause();
  }

  // web/workbench.js
  var workbenches = {
    listener: { name: "\u89C2\u6D4B\u5458", title: "\u6DF1\u7A7A\u89C2\u6D4B\u7AD9", detail: "\u6700\u540E\u4E00\u6761\u4F1A\u8BDD\u56DE\u58F0\u5DF2\u5F52\u6863", code: "OBS", credit: "ESO/VISTA/J. Emerson \xB7 Cambridge Astronomical Survey Unit \xB7 ESO" },
    navigator: { name: "\u9886\u822A\u5458", title: "\u822A\u7EBF\u6307\u6325\u53F0", detail: "\u822A\u7EBF\u590D\u6838\u5B8C\u6210\uFF0C\u539F\u4F1A\u8BDD\u5DF2\u63A5\u7EED", code: "NAV", credit: "NASA Goddard Space Flight Center/Jeremy Schnittman \xB7 ESO" },
    weaver: { name: "\u6784\u7B51\u5458", title: "\u4E2D\u7EE7\u5EFA\u9020\u53F0", detail: "\u4E09\u5904\u4E2D\u7EE7\u5DF2\u63A5\u5165\uFF0C\u5DE5\u5177\u5DE5\u4F5C\u53F0\u5C31\u7EEA", code: "BLD", credit: "ESO/T. Preibisch" }
  };
  var ENTRY_MS = 6200;
  var ENTRY_UNCOVER_MS = 5350;
  var ENTRY_SCENE_MS = 3850;
  var ENTRY_REDUCED_MS = 3200;
  var clamp = (value) => Math.max(0, Math.min(1, value));
  function recordNumber(role, stamp2 = /* @__PURE__ */ new Date()) {
    const pad = (value) => String(value).padStart(2, "0");
    const date = String(stamp2.getFullYear()).slice(-2) + pad(stamp2.getMonth() + 1) + pad(stamp2.getDate());
    return `DSH-${date}-${workbenches[role].code}-${pad(stamp2.getHours())}${pad(stamp2.getMinutes())}`;
  }
  function prepareRoleScenes(base = new URL("/assets/workbench/", location.href).href) {
    prepareSky(base);
  }
  function createRoleScene(canvas, role) {
    const ctx = canvas.getContext("2d", { alpha: false });
    let width = 0, height = 0;
    return function draw(seconds, progress = 1, light = false, motion = true) {
      const visibleWidth = canvas.clientWidth, visibleHeight = canvas.clientHeight;
      const ratio = Math.min(devicePixelRatio || 1, 1.35, 1920 / Math.max(1, visibleWidth), 1440 / Math.max(1, visibleHeight));
      const nextWidth = Math.max(1, Math.round(visibleWidth * ratio));
      const nextHeight = Math.max(1, Math.round(visibleHeight * ratio));
      if (width !== nextWidth || height !== nextHeight) {
        width = canvas.width = nextWidth;
        height = canvas.height = nextHeight;
      }
      paintSky(ctx, role, width, height, seconds, progress, light, motion);
    };
  }
  var activeNavigation = 0;
  function animateRoleScene(canvas, role, { entry, light, quiet, finish, coveredUntil = 0, origin = performance.now() } = {}) {
    const render = createRoleScene(canvas, role);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const duration = motion.matches ? ENTRY_REDUCED_MS : ENTRY_MS;
    if (role === "navigator") activeNavigation++;
    let frame = 0;
    let last = -Infinity;
    let stopped = false;
    function stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      if (role === "navigator" && --activeNavigation === 0) pauseSkyFilm();
    }
    function draw(now) {
      const progress = entry && !motion.matches ? clamp((now - origin) / ENTRY_SCENE_MS) : 1;
      const silent = quiet?.() || motion.matches;
      if ((motion.matches || now >= coveredUntil) && now - last >= (silent && !entry ? 240 : 15)) {
        render(silent ? 0 : Math.max(0, (now - origin) / 1e3), progress, light?.(), !silent);
        last = now;
      }
      if (entry && now - origin >= duration) {
        stop();
        finish?.();
      } else frame = requestAnimationFrame(draw);
    }
    draw(performance.now());
    return stop;
  }
  function playWorkbenchEntry(role, onEnd, { parent = document.body, origin = performance.now(), onDark } = {}) {
    const info = workbenches[role];
    const layer = document.createElement("div");
    layer.className = "echo-workbench-entry";
    layer.dataset.role = role;
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--echo-entry-uncover", `${ENTRY_UNCOVER_MS}ms`);
    layer.style.setProperty("--echo-entry-fade", `${ENTRY_MS - ENTRY_UNCOVER_MS}ms`);
    layer.style.setProperty("--echo-entry-reduced-uncover", `${ENTRY_REDUCED_MS - 180}ms`);
    const canvas = document.createElement("canvas");
    const copy = document.createElement("div");
    const roleLine = document.createElement("span");
    const title = document.createElement("strong");
    const detail = document.createElement("p");
    const code = document.createElement("small");
    const credit = document.createElement("span");
    credit.className = "echo-sky-credit";
    credit.textContent = info.credit;
    roleLine.textContent = info.name;
    title.textContent = info.title;
    detail.textContent = info.detail;
    code.textContent = recordNumber(role);
    copy.append(roleLine, title, detail, code);
    layer.append(canvas, copy, credit);
    parent.append(layer);
    const darkTimer = onDark ? setTimeout(onDark, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 400) : null;
    const stop = animateRoleScene(canvas, role, {
      entry: true,
      origin,
      finish() {
        layer.remove();
        onEnd?.();
      }
    });
    return () => {
      clearTimeout(darkTimer);
      stop();
      layer.remove();
    };
  }

  // src/workbench-switch.js
  var TAU2 = Math.PI * 2;
  var profiles = {
    listener: { ink: [169, 199, 255], flatness: 0.61, turn: -0.28, facets: 0, pinch: 1 },
    navigator: { ink: [251, 156, 111], flatness: 0.3, turn: -0.36, facets: 0, pinch: 0 },
    weaver: { ink: [221, 202, 161], flatness: 0.7, turn: -0.11, facets: 1, pinch: 0 },
    default: { ink: [193, 214, 233], flatness: 0.63, turn: 0, facets: 0, pinch: 0 }
  };
  var grains = Array.from({ length: 132 }, (_, i) => ({
    angle: i * 2.399963,
    depth: i * 0.381966 % 1,
    phase: i * 0.73131 % 1
  }));
  var clamp2 = (value) => Math.min(1, Math.max(0, value));
  var ease2 = (start, end, value) => {
    const t = clamp2((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  };
  var mix = (a, b, t) => a + (b - a) * t;
  var tint = (ink, opacity) => `rgba(${ink.join(",")},${clamp2(opacity)})`;
  function drawRelay(ctx, width, height, source, target, progress) {
    ctx.clearRect(0, 0, width, height);
    const transmission = ease2(0.28, 0.67, progress);
    const gather = ease2(0.04, 0.36, progress);
    const wave = ease2(0.4, 0.86, progress);
    const envelope = ease2(0, 0.18, progress) * (1 - ease2(0.75, 1, progress));
    const aperture = ease2(0.32, 0.44, progress) * (1 - ease2(0.45, 0.66, progress));
    const radius = Math.min(width, height) * (0.25 - 0.135 * gather + 0.45 * wave);
    const x = width * (0.83 - 0.23 * gather + 0.22 * wave);
    const y = height * (0.37 + 0.12 * gather - 0.09 * wave);
    const turn = mix(source.turn, target.turn, transmission);
    const flatness = mix(source.flatness, target.flatness, transmission);
    const facets = mix(source.facets, target.facets, transmission);
    const pinch = mix(source.pinch, target.pinch, transmission);
    const bloom = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.55);
    bloom.addColorStop(0, tint(target.ink, envelope * 0.14 + aperture * 0.22));
    bloom.addColorStop(0.47, tint(source.ink, envelope * 0.07));
    bloom.addColorStop(1, tint(target.ink, 0));
    ctx.fillStyle = bloom;
    ctx.fillRect(x - radius * 1.55, y - radius * 1.55, radius * 3.1, radius * 3.1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    const spectrum = ctx.createLinearGradient(-radius, -radius * 0.44, radius, radius * 0.52);
    spectrum.addColorStop(0, tint(source.ink, 0.14));
    spectrum.addColorStop(0.29, tint(source.ink, 0.88));
    spectrum.addColorStop(0.57, tint([248, 245, 233], 0.72));
    spectrum.addColorStop(0.79, tint(target.ink, 0.85));
    spectrum.addColorStop(1, tint(target.ink, 0.13));
    let crestX = 0, crestY = 0;
    const orbitInk = target.ink.map((channel, i) => Math.round(mix(source.ink[i], channel, transmission)));
    for (let ridge = 0; ridge < 7; ridge++) {
      const swell = 1 + ridge * 0.048;
      const length = TAU2 * (0.36 + 0.37 * gather + 0.18 * wave);
      ctx.beginPath();
      for (let step = 0; step <= 68; step++) {
        const flow = 0.48 * progress + 2.2 * gather + 2.2 * wave;
        const angle = step / 68 * length + flow + ridge * 0.19;
        const hex = Math.cos(Math.PI / 6) / Math.cos(angle % (Math.PI / 3) - Math.PI / 6);
        const line = radius * swell * mix(1, hex, facets) * (1 + Math.sin(angle * 3 + ridge) * ridge * 4e-3);
        const vertical = Math.sin(angle);
        const px = Math.cos(angle) * line;
        const py = Math.sign(vertical) * Math.abs(vertical) ** (1 + pinch * 0.64) * line * flatness;
        ctx.lineTo(px, py);
        if (ridge === 0 && step === 68) {
          crestX = px;
          crestY = py;
        }
      }
      ctx.strokeStyle = spectrum;
      ctx.globalAlpha = envelope * (ridge === 0 ? 0.95 : 0.41 - ridge * 0.047);
      ctx.lineWidth = ridge === 0 ? 1.9 : 1.15;
      ctx.stroke();
      if (ridge === 0) {
        ctx.globalAlpha = envelope * 0.11;
        ctx.lineWidth = 12;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    const crestRadius = 17 + radius * 0.085;
    const crest = ctx.createRadialGradient(crestX, crestY, 0, crestX, crestY, crestRadius);
    crest.addColorStop(0, tint([250, 244, 228], envelope * 0.7));
    crest.addColorStop(0.14, tint(target.ink, envelope * 0.29));
    crest.addColorStop(0.47, tint(source.ink, envelope * 0.09));
    crest.addColorStop(1, tint(source.ink, 0));
    ctx.fillStyle = crest;
    ctx.fillRect(crestX - crestRadius, crestY - crestRadius, crestRadius * 2, crestRadius * 2);
    if (aperture > 2e-3) {
      const core = ctx.createLinearGradient(-radius * 1.8, 0, radius * 1.8, 0);
      core.addColorStop(0, tint(source.ink, 0));
      core.addColorStop(0.34, tint(source.ink, aperture * 0.6));
      core.addColorStop(0.5, tint([247, 246, 233], aperture * 0.97));
      core.addColorStop(0.68, tint(target.ink, aperture * 0.55));
      core.addColorStop(1, tint(target.ink, 0));
      ctx.fillStyle = core;
      ctx.fillRect(-radius * 1.8, -0.6, radius * 3.6, 1.2);
      ctx.strokeStyle = tint(orbitInk, aperture * 0.37);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.33, radius * 0.3, 0, 0, TAU2);
      ctx.stroke();
    }
    for (const { angle, depth, phase } of grains) {
      const expand = radius * (0.68 + depth * 0.55 + wave * depth * 0.67);
      const spin = angle + gather * (2.8 + depth * 1.7) + wave * (1.28 + depth * 3.6);
      const dot = (0.56 + depth ** 2 * 1.8) * (1 + transmission * 0.22);
      const ink = phase < transmission ? target.ink : source.ink;
      const px = Math.cos(spin) * expand, py = Math.sin(spin) * expand * (flatness + depth * 0.15);
      ctx.fillStyle = tint(ink, envelope * (0.2 + depth * 0.68));
      ctx.fillRect(px, py, dot * (1 + depth), dot);
      if (depth > 0.72 && wave > 0.02) {
        const lead = wave * (5 + depth * 22);
        ctx.strokeStyle = tint(ink, envelope * depth * 0.35);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(px - Math.cos(spin) * lead, py - Math.sin(spin) * lead);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  function playWorkbenchSwitch({ frame, previous, from, to, commit, finish }) {
    const duration = 2460;
    const transfer = 835;
    const ratio = Math.min(devicePixelRatio || 1, 1.25);
    const fx = document.createElement("canvas");
    fx.className = "echo-switch-relay";
    fx.width = Math.max(1, Math.round(frame.clientWidth * ratio));
    fx.height = Math.max(1, Math.round(frame.clientHeight * ratio));
    fx.setAttribute("aria-hidden", "true");
    frame.append(fx);
    const ctx = fx.getContext("2d");
    ctx.scale(ratio, ratio);
    const source = profiles[from ?? "default"];
    const target = profiles[to ?? "default"];
    let plate;
    if (previous?.width && previous.height) {
      plate = document.createElement("canvas");
      plate.className = "echo-switch-previous";
      plate.width = previous.width;
      plate.height = previous.height;
      plate.setAttribute("aria-hidden", "true");
      plate.getContext("2d").drawImage(previous, 0, 0);
      frame.append(plate);
    }
    let committed = false;
    let animation = 0;
    const start = performance.now();
    function stop() {
      cancelAnimationFrame(animation);
      plate?.remove();
      fx.remove();
    }
    function render(now) {
      const elapsed = now - start;
      if (!committed && elapsed >= transfer) {
        committed = true;
        commit();
        plate?.animate([
          { opacity: 1, transform: "scale(1.018)" },
          { opacity: 0.55, transform: "scale(1.044)", offset: 0.46 },
          { opacity: 0, transform: "scale(1.076)" }
        ], { duration: 1040, easing: "cubic-bezier(.38,.06,.24,1)", fill: "forwards" });
      }
      drawRelay(ctx, fx.width / ratio, fx.height / ratio, source, target, clamp2(elapsed / duration));
      if (elapsed >= duration) {
        stop();
        finish();
      } else animation = requestAnimationFrame(render);
    }
    animation = requestAnimationFrame(render);
    return stop;
  }

  // web/workbench.css
  var workbench_default = '.echo-workbench-entry {\n  --echo-entry-ink: #a9d0ff;\n  position: fixed;\n  z-index: 2147483001;\n  inset: 0;\n  pointer-events: none;\n  overflow: hidden;\n  color: #f2f6fc;\n  background: #f6f7f6;\n  isolation: isolate;\n  animation: echo-entry-uncover var(--echo-entry-fade) var(--echo-entry-uncover) ease-in-out both;\n}\n.echo-workbench-entry[data-role="navigator"] { --echo-entry-ink: #ffb991; }\n.echo-workbench-entry[data-role="weaver"] { --echo-entry-ink: #ffda89; }\n.echo-workbench-entry canvas { display: block; width: 100%; height: 100%; }\n.echo-workbench-entry > div {\n  position: absolute;\n  inset: auto auto clamp(34px,9vh,110px) clamp(28px,8vw,112px);\n  padding: 4px 23px 7px;\n  border-inline-start: 1px solid color-mix(in srgb, var(--echo-entry-ink) 70%, transparent);\n  background: linear-gradient(90deg,#030609c9,transparent);\n  text-align: left;\n  font-family: "Segoe UI", "Microsoft YaHei UI", sans-serif;\n  text-shadow: 0 2px 12px #020408;\n  animation: echo-entry-title .62s .68s cubic-bezier(.24,.6,.32,1) both,\n    echo-entry-copy-depart .56s var(--echo-entry-uncover) ease-in forwards;\n}\n.echo-workbench-entry[data-role="navigator"] > div { border-inline-start-width: 3px; border-inline-start-style: double; }\n.echo-workbench-entry[data-role="weaver"] > div { border-inline-start-width: 3px; }\n.echo-workbench-entry strong { display: block; margin-block: 5px 2px; font-size: clamp(20px,3.8vw,53px); line-height: 1.16; font-weight: 600; letter-spacing: .08em; }\n.echo-workbench-entry span { color: var(--echo-entry-ink); font-size: clamp(10px,1.45vw,14px); letter-spacing: .18em; }\n.echo-workbench-entry p { margin: 9px 0 13px; font-size: clamp(10px,1.5vw,14px); color: #d8e0e5; }\n.echo-workbench-entry small { color: var(--echo-entry-ink); font: 11px/1.4 "Cascadia Mono", Consolas, monospace; letter-spacing: .13em; }\n.echo-workbench-entry .echo-sky-credit {\n  position: absolute;\n  right: clamp(14px, 3vw, 43px);\n  bottom: 12px;\n  max-width: 80%;\n  color: #e5ecf3;\n  background: #0205099a;\n  padding: 2px 5px;\n  font: 10px/1.3 "Segoe UI", sans-serif;\n  letter-spacing: 0;\n  text-align: right;\n  animation: echo-entry-title .62s .86s ease both,\n    echo-entry-copy-depart .56s var(--echo-entry-uncover) ease-in forwards;\n}\n@keyframes echo-entry-uncover { from { opacity: 1; } to { opacity: 0; } }\n@keyframes echo-entry-title {\n  from { opacity: 0; transform: translateY(8px); }\n  to { opacity: 1; transform: none; }\n}\n@keyframes echo-entry-copy-depart { to { opacity: 0; } }\n@media (prefers-reduced-motion: reduce) {\n  .echo-workbench-entry { animation-duration: 180ms; animation-delay: var(--echo-entry-reduced-uncover); }\n  .echo-workbench-entry > :is(div,.echo-sky-credit) { animation: none; }\n}\n#preview-complete.echo-preview-complete {\n  position: fixed;\n  inset: 0;\n  display: grid;\n  align-content: end;\n  justify-items: start;\n  text-align: left;\n  gap: 10px;\n  padding: clamp(28px,8vw,112px);\n  color: #eef4fa;\n  font-family: "Segoe UI", "Microsoft YaHei UI", sans-serif;\n  overflow: hidden;\n}\n#preview-complete[hidden] { display: none; }\n#preview-complete canvas { position: absolute; inset: 0; width: 100%; height: 100%; }\n#preview-complete > :not(canvas) { position: relative; margin: 0; text-shadow: 0 1px 8px #000; }\n#preview-complete h1 { font-size: clamp(24px,4vw,48px); line-height: 1.18; }\n#preview-complete button { margin-top: 10px; background: #10171e; color: #f4f7fa; }\n';

  // src/host-workbench.css
  var host_workbench_default = `html[data-echo-role="listener"] {
  --echo-base: #040a1a;
  --echo-edge: #1d3d77;
  --echo-accent: #80abe3;
  --echo-on-accent: #04132f;
  --echo-sheet: #081e42;
  --echo-controls: #0c2754;
  --echo-sidebar-alpha: 83%;
  --echo-input-alpha: 94%;
  --echo-header-alpha: 78%;
  --echo-shape: 18px;
  --echo-button-shape: 15px;
  --echo-card-shadow: inset 0 1px #76a7ee29, 0 12px 32px #02072770;
}
html[data-echo-role="navigator"] {
  --echo-base: #140e1c;
  --echo-edge: #694257;
  --echo-accent: #e5ad8c;
  --echo-on-accent: #361527;
  --echo-sheet: #291b2e;
  --echo-controls: #422941;
  --echo-sidebar-alpha: 67%;
  --echo-input-alpha: 88%;
  --echo-header-alpha: 63%;
  --echo-shape: 26px 26px 12px 12px;
  --echo-button-shape: 999px;
  --echo-card-shadow: inset 0 1px #ffb7942a, 0 18px 36px #180a205c;
}
html[data-echo-role="weaver"] {
  --echo-base: #0a1a19;
  --echo-edge: #426c5f;
  --echo-accent: #e7c07c;
  --echo-on-accent: #272013;
  --echo-sheet: #16302c;
  --echo-controls: #234338;
  --echo-sidebar-alpha: 94%;
  --echo-input-alpha: 97%;
  --echo-header-alpha: 91%;
  --echo-shape: 7px;
  --echo-button-shape: 5px;
  --echo-card-shadow: inset 0 0 0 3px #081f1968, 0 12px 28px #061a184c;
}
html[data-echo-role="listener"] body:not([data-ds-dark-theme]) {
  --echo-base: #deebff;
  --echo-edge: #83a7dc;
  --echo-accent: #214e98;
  --echo-on-accent: #fff;
  --echo-sheet: #edf4ff;
  --echo-controls: #cddfff;
  --echo-card-shadow: 0 10px 28px #2035531d;
}
html[data-echo-role="navigator"] body:not([data-ds-dark-theme]) {
  --echo-base: #f8e1e6;
  --echo-edge: #ce8e9e;
  --echo-accent: #9c3850;
  --echo-on-accent: #fff;
  --echo-sheet: #fff0ef;
  --echo-controls: #f5cdd5;
  --echo-card-shadow: 0 14px 30px #703c4b24;
}
html[data-echo-role="weaver"] body:not([data-ds-dark-theme]) {
  --echo-base: #dcefe1;
  --echo-edge: #83ae91;
  --echo-accent: #7c4f17;
  --echo-on-accent: #fff;
  --echo-sheet: #edf8eb;
  --echo-controls: #cae7d0;
  --echo-card-shadow: inset 0 0 0 3px #6d886729, 0 9px 25px #3e5a5522;
}
html:is([data-echo-role],[data-echo-switching]) :--echo-frame { isolation: isolate; }
html[data-echo-role] :--echo-frame {
  background: var(--echo-base);
}
#echo-workbench-scene {
  position: absolute;
  z-index: -1;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
}
html[data-echo-role] :--echo-center,
html[data-echo-role] :--echo-conversation-root { background: transparent; }
html[data-echo-role] :--echo-frame :--echo-sidebar {
  border-inline-end: 1px solid var(--echo-edge);
  background: color-mix(in srgb, var(--echo-sheet) calc(var(--echo-sidebar-alpha) + var(--echo-glass-offset, 0%)), transparent);
}
html[data-echo-role] :--echo-frame :--echo-sidebar-root { background: transparent; }
html[data-echo-role="weaver"] :--echo-sidebar { box-shadow: inset -3px 0 color-mix(in srgb,var(--echo-edge) 37%,transparent); }

html[data-echo-role] :--echo-header {
  background: color-mix(in srgb, var(--echo-sheet) var(--echo-header-alpha), transparent);
  border-bottom: 1px solid var(--echo-edge);
}
html[data-echo-role="weaver"] :--echo-header { box-shadow: inset 0 -3px color-mix(in srgb,var(--echo-edge) 29%,transparent); }
html[data-echo-role] [data-conversation-content] { background: transparent; }
html[data-echo-role] [data-conversation-scroll] {
  background-image: linear-gradient(90deg,
    color-mix(in srgb,var(--echo-base) 23%,transparent),
    color-mix(in srgb,var(--echo-base) 91%,transparent) 24%,
    color-mix(in srgb,var(--echo-base) 94%,transparent) 64%,
    color-mix(in srgb,var(--echo-base) 22%,transparent));
}
html[data-echo-role] [data-composer-seat] { background: transparent; }
html[data-echo-role] [data-composer-seat]:not(:has(:--echo-composer-hero)) {
  background-image: radial-gradient(ellipse 49% 110% at 50% 100%,
    color-mix(in srgb,var(--echo-base) 58%,transparent),transparent);
}
html[data-echo-role] [data-composer-card] {
  background: color-mix(in srgb, var(--echo-sheet) calc(var(--echo-input-alpha) + var(--echo-glass-offset, 0%)), transparent);
  border-radius: var(--echo-shape);
  --echo-rim-bright: color-mix(in srgb,var(--echo-accent) 58%,transparent);
  --echo-rim-faint: color-mix(in srgb,var(--echo-accent) 23%,transparent);
  --echo-rim-recess: color-mix(in srgb,var(--echo-base) 70%,transparent);
  box-shadow: 0 0 0 1px var(--echo-edge), var(--echo-card-shadow), var(--echo-focus-halo, 0 0 transparent);
}
html[data-echo-role] [data-composer-card]:focus-within { --echo-focus-halo: 0 0 19px var(--echo-rim-faint); }
html[data-echo-role] [data-composer-card] :--echo-placeholder {
  color: color-mix(in srgb, var(--dsw-alias-label-primary) 68%, var(--echo-sheet));
}
html[data-echo-role] [data-chat-flow-kind="user"] :--echo-user-text {
  background: color-mix(in srgb, var(--echo-controls) 94%, transparent);
  border-radius: var(--echo-shape);
}
html[data-echo-role] :--echo-new-session {
  background-color: var(--echo-controls);
  border-radius: var(--echo-button-shape);
  color: var(--dsw-alias-label-primary);
  box-shadow: inset 0 0 0 1px var(--echo-edge);
}
html[data-echo-role="navigator"] :--echo-new-session { box-shadow: inset 3px 0 var(--echo-accent), inset 0 0 0 1px var(--echo-edge); }
html[data-echo-role="weaver"] :--echo-new-session,
html[data-echo-role="weaver"] [data-composer-card] { corner-shape: bevel; }
html[data-echo-role] :is(:--echo-new-session, :--echo-panel-button):hover {
  background-color: color-mix(in srgb,var(--echo-accent) 16%,var(--echo-controls));
}
html[data-echo-role] :--echo-panel-button { border-radius: var(--echo-button-shape); }
html[data-echo-role] :--echo-panel-active { background-color: var(--echo-controls); }
html[data-echo-role="navigator"] :--echo-panel-active { box-shadow: inset 2px 0 var(--echo-accent); }
html[data-echo-role] [data-composer-card] :is(:--echo-send, :--echo-add, :--echo-model, :--echo-permission) {
  border-radius: var(--echo-button-shape);
  corner-shape: inherit;
}
html[data-echo-role] [data-composer-card] :--echo-send:not(:disabled) {
  background-color: var(--echo-accent);
  color: var(--echo-on-accent);
}
html[data-echo-role] :is(:--echo-new-session, :--echo-panel-button, :--echo-send, :--echo-add, :--echo-model, :--echo-permission):focus-visible {
  outline-color: var(--echo-accent);
}
html[data-echo-role] :is(:--echo-brand-mark, :--echo-rail-mark) {
  position: relative;
  min-inline-size: 24px;
  min-block-size: 24px;
}
html[data-echo-role] :is(:--echo-brand-mark, :--echo-rail-mark) :is(svg,img) { opacity: 0; }
html[data-echo-role] :is(:--echo-brand-mark, :--echo-rail-mark)::after {
  content: '';
  position: absolute;
  inset: 0;
  margin: auto;
  width: 24px;
  height: 24px;
  mask: var(--echo-brand-mark) center / contain no-repeat;
  background-color: var(--echo-accent);
  pointer-events: none;
}
@media (prefers-reduced-transparency: reduce) {
  html[data-echo-role] :--echo-frame :is(:--echo-sidebar, :--echo-header, [data-composer-card]) {
    background: var(--echo-sheet);
    backdrop-filter: none;
  }
}

html[data-echo-role] :--echo-frame {
  --echo-faint: color-mix(in srgb, var(--echo-accent) 18%, transparent);
  --echo-glass: color-mix(in srgb, var(--echo-sheet) 64%, transparent);
  --echo-line: color-mix(in srgb, var(--echo-accent) 38%, transparent);
}
html[data-echo-role="listener"] :--echo-frame {
  --echo-sidebar-alpha: 22%;
  --echo-header-alpha: 63%;
  --echo-input-alpha: 45%;
  --echo-button-shape: 22px;
  --echo-shape: 26px;
}
html[data-echo-role="navigator"] :--echo-frame {
  --echo-sidebar-alpha: 22%;
  --echo-header-alpha: 54%;
  --echo-input-alpha: 46%;
  --echo-shape: 34px 19px 25px 13px;
}
html[data-echo-role="weaver"] :--echo-frame {
  --echo-sidebar-alpha: 26%;
  --echo-header-alpha: 79%;
  --echo-input-alpha: 51%;
  --echo-button-shape: 6px;
  --echo-shape: 10px 10px 6px 6px;
}
html[data-echo-role] :--echo-frame :--echo-sidebar {
  background-image: linear-gradient(180deg,color-mix(in srgb,var(--echo-base) 62%,transparent),transparent 56%);
}
html[data-echo-role] :--echo-sidebar :--echo-sidebar-root { position: relative; isolation: isolate; }
.echo-side-atmosphere {
  display: none;
  position: absolute;
  z-index: -1;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
html[data-echo-role] .echo-side-atmosphere { display: block; }
.echo-side-atmosphere::before {
  position: absolute;
  inset: 0 0 0 auto;
  width: 12px;
  content: '';
  background:
    linear-gradient(180deg,transparent 2%,var(--echo-line) 20%,var(--echo-faint) 57%,var(--echo-line) 84%,transparent) right center / 1px 100% no-repeat,
    linear-gradient(180deg,transparent 9%,var(--echo-edge) 26% 70%,transparent 96%) right 3px center / 1px 100% no-repeat,
    linear-gradient(270deg,var(--echo-faint),transparent 74%);
}
html[data-echo-role="listener"] .echo-side-atmosphere::before {
  background:
    radial-gradient(ellipse at 100% 24%,var(--echo-line),transparent 65%) right 0 top / 7px 36% no-repeat,
    radial-gradient(ellipse at 100% 76%,var(--echo-line),transparent 61%) right 0 bottom / 8px 40% no-repeat,
    linear-gradient(180deg,transparent,var(--echo-line) 28%,var(--echo-faint) 51%,var(--echo-line) 77%,transparent) right center / 1px 100% no-repeat;
}
html[data-echo-role="navigator"] .echo-side-atmosphere::before {
  background:
    repeating-linear-gradient(180deg,var(--echo-line) 0 1px,transparent 1px 8px) right 3px top 30px / 5px 136px no-repeat,
    repeating-linear-gradient(180deg,var(--echo-line) 0 1px,transparent 1px 8px) right 3px bottom 46px / 5px 96px no-repeat,
    linear-gradient(180deg,transparent,var(--echo-line) 22%,var(--echo-edge) 71%,transparent) right center / 1px 100% no-repeat;
}
html[data-echo-role="weaver"] .echo-side-atmosphere::before {
  background:
    linear-gradient(180deg,transparent 9%,var(--echo-line) 21%,var(--echo-edge) 59%,var(--echo-line) 86%,transparent) right center / 1px 100% no-repeat,
    repeating-linear-gradient(180deg,var(--echo-faint) 0 3px,transparent 3px 25px) right 4px center / 4px 83% no-repeat,
    linear-gradient(270deg,var(--echo-edge),transparent 72%) right center / 6px 100% no-repeat;
}
.echo-side-atmosphere > i { position: absolute; display: block; }
.echo-side-instruments {
  position: absolute;
  inset: 0 0 auto;
  height: min(320px, 67%);
  isolation: isolate;
  overflow: hidden;
  mask-image: linear-gradient(180deg,#000 0 75%,transparent);
}
.echo-side-instruments::before,
.echo-side-instruments::after,
.echo-side-instruments i {
  position: absolute;
  content: '';
  pointer-events: none;
}
.echo-side-instruments::before {
  inset: -21% -45% -18% -21%;
  background: var(--echo-sand) 62% 38% / cover no-repeat;
  filter: var(--echo-dust-filter, none);
  mask-image: linear-gradient(96deg,transparent 21%,#000b 56%,#000 88%);
  animation: echo-instruments-drift 18s ease-in-out infinite alternate;
}
.echo-side-instruments::after {
  inset: 0;
  background: linear-gradient(90deg,color-mix(in srgb,var(--echo-base) 80%,transparent),transparent 61%);
}
.echo-side-instruments i {
  inset: 24% -56% 22% 35%;
  border: 1px solid var(--echo-line);
  border-radius: 50%;
  background: radial-gradient(circle at 17% 28%,var(--echo-accent) 0 .65px,transparent 3px),
    radial-gradient(circle at 23% 77%,var(--echo-accent) 0 .65px,transparent 2.5px);
  rotate: -42deg;
  opacity: .61;
  animation: echo-instruments-scan 11s ease-in-out infinite alternate;
}
html[data-echo-role="navigator"] .echo-side-instruments i { inset: 26% -72% 28% 36%; rotate: -23deg; border-bottom-color: transparent; }
html[data-echo-role="weaver"] .echo-side-instruments i {
  inset: 20% -42% 14% 44%;
  rotate: -16deg;
  border-radius: 3px;
  background: repeating-linear-gradient(90deg,var(--echo-faint) 0 1px,transparent 1px 14px);
  mask-image: linear-gradient(135deg,transparent,#000 37%,transparent 80%);
}
@keyframes echo-instruments-drift { from { transform: translate(-3%,7%) rotate(-17deg); opacity: .35; } to { transform: translate(5%,-5%) rotate(-7deg); opacity: .74; } }
@keyframes echo-instruments-scan { from { transform: translate(0,4%); opacity: .35; } to { transform: translate(-11%,-5%); opacity: .78; } }
.echo-side-observatory {
  position: absolute;
  inset: auto 0 5% 0;
  height: min(49%, 380px);
  overflow: hidden;
  mask-image: linear-gradient(0deg,transparent, #000 21% 60%,transparent 100%);
}
.echo-side-observatory i { display: block; position: absolute; }
html[data-echo-role="listener"] .echo-side-observatory i:nth-child(1) {
  width: 136%; aspect-ratio: 1;
  left: -56%; bottom: -18%;
  border-radius: 50%;
  background: var(--echo-helix) center / cover;
  mask-image: radial-gradient(circle,#000 7%,#000d 39%,transparent 68%);
  opacity: .56;
  mix-blend-mode: screen;
  animation: echo-observatory-helix 64s linear infinite;
}
html[data-echo-role="listener"] .echo-side-observatory i:nth-child(2) {
  width: 115%; height: 51%; left: -36%; bottom: 14%;
  border-radius: 50%;
  color: #9cc9ff;
  border: 1px solid #6da9ff77;
  background: radial-gradient(circle at 21% 91%,#def0ffc7 0 1px,#5b9cff78 2px,transparent 8px),
    radial-gradient(circle at 87% 24%,#dbeaffc2 0 .9px,#639aff76 2px,transparent 7px);
  rotate: -37deg;
  animation: echo-observatory-orbit 12s ease-in-out infinite alternate;
}
html[data-echo-role="listener"] .echo-side-observatory i:nth-child(3) {
  width: 101%; aspect-ratio: 1; left: -36%; bottom: 6%;
  background: radial-gradient(circle at 71% 23%,#f1f4ffca 0 1.1px,#a1beff57 2px,transparent 9px),
    radial-gradient(circle at 29% 57%,#e8caffab 0 1px,#e6a5f446 2px,transparent 7px),
    radial-gradient(circle at 86% 50%,#d7efffb9 0 1px,transparent 3px);
  animation: echo-observatory-helix 33s linear infinite reverse;
}
html[data-echo-role="navigator"] .echo-side-observatory i:nth-child(1) {
  width: 184%; aspect-ratio: 1.23; bottom: -24%; left: -90%;
  border-radius: 45%;
  background: var(--echo-disc) center / 121% auto no-repeat;
  mask-image: radial-gradient(ellipse,#000 12%,#000e 39%,transparent 69%);
  mix-blend-mode: screen;
  opacity: .68;
  animation: echo-observatory-disc 13s ease-in-out infinite alternate;
}
html[data-echo-role="navigator"] .echo-side-observatory i:nth-child(2),
html[data-echo-role="navigator"] .echo-side-observatory i:nth-child(3) {
  width: 134%; height: 25%; bottom: 32%; left: -35%;
  border-radius: 50%;
  border: 1px solid #ecaa8559;
  background: radial-gradient(circle at 85% 15%,#ffe1bacf 0 1px,#ed94694e 2px,transparent 10px),
    radial-gradient(circle at 92% 63%,#ffd6b069 0 .9px,transparent 4px);
  rotate: -29deg;
  animation: echo-observatory-orbit 9s ease-in-out infinite alternate;
}
html[data-echo-role="navigator"] .echo-side-observatory i:nth-child(3) {
  bottom: 26%; left: -43%; width: 151%; height: 39%;
  border-color: #dca29d44;
  animation-delay: -4s;
  animation-direction: alternate-reverse;
}
html[data-echo-role="weaver"] .echo-side-observatory i:nth-child(1) {
  width: 147%; aspect-ratio: 1.15; bottom: -4%; left: -37%;
  background: var(--echo-carina) 72% center / cover no-repeat;
  mask-image: radial-gradient(ellipse,#000 6%,#000d 47%,transparent 72%);
  mix-blend-mode: screen;
  opacity: .56;
  animation: echo-observatory-cloud 16s ease-in-out infinite alternate;
}
html[data-echo-role="weaver"] .echo-side-observatory i:nth-child(2) {
  width: 98%; height: 39%; bottom: 23%; left: -12%;
  transform: skew(24deg, -24deg) rotate(-8deg);
  background: linear-gradient(0deg,#ddbd828f 0 1px,transparent 1px calc(100% - 1px),#b6bfaa63 calc(100% - 1px)),
    repeating-linear-gradient(90deg,#a0b7ae48 0 1px,transparent 1px 20px),
    repeating-linear-gradient(0deg,#829f9b40 0 1px,transparent 1px 16px),
    radial-gradient(ellipse 110px 32px at center,#9dbab331,transparent);
  mask-image: linear-gradient(90deg,#000 12% 62%,transparent 100%);
}
html[data-echo-role="weaver"] .echo-side-observatory i:nth-child(3) {
  width: 87%; height: 54%; bottom: 14%; left: -1%;
  background: radial-gradient(circle at 18% 78%,#f4d394 0 1.1px,#d8b57d69 3px,transparent 11px),
    radial-gradient(circle at 43% 54%,#fff0bf 0 1.4px,#eeb77575 3px,transparent 15px),
    radial-gradient(circle at 71% 39%,#efe39a 0 1.2px,#d6c68a65 3.4px,transparent 10px),
    radial-gradient(circle at 85% 63%,#dbc588 0 1px,#cfb4705d 3px,transparent 9px);
  mask-image: linear-gradient(140deg,#000 29%,#0004 39%,#000 49%,#0004 62%,#000 75%);
  mask-size: 135% 230%;
  animation: echo-observatory-nodes 7s linear infinite alternate;
}
@keyframes echo-observatory-helix { to { transform: rotate(360deg); } }
@keyframes echo-observatory-disc { from { transform: translate(-4%,4%) rotate(-15deg) scale(.94); } to { transform: translate(8%,-8%) rotate(-23deg) scale(1.06); } }
@keyframes echo-observatory-orbit { from { transform: translate(-5%,10%) rotate(9deg); opacity: .41; } to { transform: translate(7%,-4%) rotate(-11deg); opacity: .85; } }
@keyframes echo-observatory-cloud { from { transform: translate(-6%,3%) rotate(-8deg); } to { transform: translate(7%,-6%) rotate(7deg); } }
@keyframes echo-observatory-nodes { from { mask-position: 0 0; opacity: .47; } to { mask-position: 0 100%; opacity: .96; } }
.echo-side-edge {
  inset: 0 0 0 auto;
  width: 7px;
  background: radial-gradient(ellipse 3px 3px at 88% 49%,var(--echo-accent),transparent),
    radial-gradient(ellipse 1.75px 44px at 88% 49%,var(--echo-accent),transparent),
    radial-gradient(ellipse 9px 59px at 100% 49%,var(--echo-line),transparent),
    radial-gradient(ellipse 1.5px 24px at 92% 67%,var(--echo-accent),transparent);
  animation: echo-edge-travel 9.2s -3.6s linear infinite;
}
.echo-side-dust {
  inset: 32% -52% 7% -48%;
  background: var(--echo-sand) center / cover no-repeat;
  filter: var(--echo-dust-filter, none);
  opacity: .66;
  mask-image: radial-gradient(ellipse at center,#000 12%,transparent 66%);
  animation: echo-dust-drift 13s -4s ease-in-out infinite alternate;
}
.echo-side-meteor {
  inset: 50% auto auto -20%;
  width: 78px;
  height: 1px;
  background: linear-gradient(90deg,transparent 0,var(--echo-line) 57%,var(--echo-accent) 97%,transparent);
  box-shadow: 18px 0 10px -1px var(--echo-line);
  animation: echo-side-meteor 8.3s -2.25s ease-out infinite;
}
.echo-side-route {
  inset: auto -35% 8% 6%;
  height: 24%;
  border: 1px solid color-mix(in srgb,var(--echo-accent) 51%,transparent);
  border-radius: 50%;
  background: radial-gradient(circle at 35% 2%,var(--echo-accent) 0 1.3px,transparent 3.4px),
    radial-gradient(circle at 18% 12%,var(--echo-accent) 0 1px,transparent 2.3px);
  mask-image: linear-gradient(180deg,#0009,transparent 45%);
  opacity: .72;
  animation: echo-side-route 10s -3s ease-in-out infinite alternate;
}
.echo-side-atmosphere::after {
  content: '';
  position: absolute;
  inset: 39% 6% 17% 4%;
  opacity: .62;
  background:
    radial-gradient(circle at 17% 69%,var(--echo-accent) 0 .5px,var(--echo-faint) 1.5px,transparent 4px),
    radial-gradient(circle at 37% 53%,var(--echo-accent) 0 1px,var(--echo-faint) 2px,transparent 6px),
    radial-gradient(circle at 59% 67%,var(--echo-accent) 0 .5px,transparent 2.3px),
    radial-gradient(circle at 71% 30%,var(--echo-accent) 0 1px,var(--echo-faint) 2.2px,transparent 7px),
    radial-gradient(circle at 87% 43%,var(--echo-accent) 0 .75px,transparent 3px);
  animation: echo-side-parallax 8s -2.8s ease-in-out infinite alternate;
}
html[data-echo-role="navigator"] .echo-side-atmosphere { --echo-dust-filter: sepia(.72) hue-rotate(327deg); }
html[data-echo-role="navigator"] .echo-side-edge { animation-duration: 7.4s; }
html[data-echo-role="navigator"] .echo-side-route { height: 15%; rotate: -18deg; }
html[data-echo-role="weaver"] .echo-side-atmosphere { --echo-dust-filter: sepia(.55) hue-rotate(28deg); }
html[data-echo-role="weaver"] .echo-side-edge { animation-direction: reverse; }
html[data-echo-role="weaver"] .echo-side-route {
  border-radius: 19px 42px 7px 19px;
  background: repeating-linear-gradient(90deg,var(--echo-faint) 0 1px,transparent 1px 13px);
}
@keyframes echo-edge-travel {
  0%, 12% { opacity: 0; transform: translateY(-49%); }
  24% { opacity: .92; }
  67% { opacity: .73; }
  86%, 100% { opacity: 0; transform: translateY(46%); }
}
@keyframes echo-dust-drift { from { transform: translate(-9%,5%) rotate(-8deg); } to { transform: translate(12%,-8%) rotate(7deg); } }
@keyframes echo-side-meteor {
  0%, 22% { opacity: 0; transform: translate(0,100px) rotate(-29deg); }
  29% { opacity: .91; }
  45%, 100% { opacity: 0; transform: translate(315px,-60px) rotate(-29deg); }
}
@keyframes echo-side-route { from { transform: translate(-15%,13%) rotate(6deg); opacity: .40; } to { transform: translate(7%,-14%) rotate(-16deg); opacity: .82; } }
@keyframes echo-side-parallax { from { transform: translate(-7px,6px); opacity: .40; } to { transform: translate(12px,-13px); opacity: .90; } }
html[data-echo-role] :--echo-sidebar :--echo-brand {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding-inline: 9px 5px;
  min-height: 31px;
  border: 1px solid var(--echo-faint);
  background: var(--echo-glass);
}
html[data-echo-role="listener"] :--echo-sidebar :--echo-brand {
  border-radius: 45% 12px 16px 24px / 90% 12px 18px 52%;
}
html[data-echo-role="navigator"] :--echo-sidebar :--echo-brand {
  border: 0;
  border-bottom: 1px solid var(--echo-line);
  border-radius: 2px 13px 1px 1px;
  background: repeating-linear-gradient(90deg, var(--echo-faint) 0 1px, transparent 1px 8px) bottom right / 41px 5px no-repeat,
    var(--echo-glass);
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-brand {
  border-radius: 5px;
  corner-shape: bevel;
  box-shadow: inset 2px 0 var(--echo-line), inset -3px 0 var(--echo-faint), inset 0 -3px #0b0b131f;
}
html[data-echo-role] :--echo-sidebar :--echo-sidebar-navigation {
  padding-block: 4px;
  border-bottom: 1px solid var(--echo-faint);
}
html[data-echo-role="listener"] :--echo-sidebar :--echo-panel-button {
  border-radius: 14px;
}
html[data-echo-role] :--echo-sidebar :is(:--echo-panel-button,:--echo-new-session) {
  transition: translate .17s ease, background-color .18s, box-shadow .18s;
}
html[data-echo-role="listener"] :--echo-sidebar :is(:--echo-panel-button,:--echo-new-session):is(:hover,:focus-visible) {
  translate: 0 -1px;
  box-shadow: inset 0 0 0 1px var(--echo-line), 0 4px 12px var(--echo-faint);
}
html[data-echo-role="navigator"] :--echo-sidebar :--echo-panel-button:is(:hover,:focus-visible) {
  box-shadow: inset 2px 0 var(--echo-accent), inset -1px 0 var(--echo-faint);
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-panel-button {
  border-radius: 5px;
  box-shadow: inset 0 -1px var(--echo-faint);
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-panel-button:is(:hover,:focus-visible) {
  box-shadow: inset 0 -2px var(--echo-line), inset 0 0 0 1px var(--echo-faint);
}
html[data-echo-role] :--echo-sidebar :--echo-workspace-header {
  background: color-mix(in srgb, var(--echo-sheet) 35%, transparent);
  border-bottom: 1px solid var(--echo-faint);
}
html[data-echo-role] :--echo-sidebar :--echo-project-row {
  border-radius: var(--echo-button-shape);
  box-shadow: inset 0 -1px var(--echo-faint);
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-project-row {
  background: var(--echo-glass);
  box-shadow: inset 2px 0 var(--echo-line), inset 0 -1px var(--echo-line);
}
html[data-echo-role] :--echo-sidebar :--echo-session-row {
  position: relative;
  border-radius: var(--echo-button-shape);
  transition: background-color .18s, box-shadow .18s;
}
html[data-echo-role] :--echo-sidebar :--echo-session-row::before {
  content: '';
  position: absolute;
  pointer-events: none;
  inset: 4px auto 4px 0;
  width: 1px;
  background: var(--echo-faint);
}
html[data-echo-role] :--echo-sidebar :--echo-session-row:hover {
  background-color: color-mix(in srgb, var(--echo-controls) 59%, transparent);
}
html[data-echo-role] :--echo-sidebar :--echo-session-row:--echo-session-selected {
  color: var(--dsw-alias-label-primary);
  background-color: color-mix(in srgb,var(--echo-controls) 90%,transparent);
}
html[data-echo-role] :--echo-sidebar :--echo-session-row:--echo-session-selected::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
}
html[data-echo-role="listener"] :--echo-sidebar :--echo-session-row:--echo-session-selected {
  box-shadow: inset 0 0 0 1px var(--echo-faint);
}
html[data-echo-role="listener"] :--echo-sidebar :--echo-session-row:--echo-session-selected::after {
  inset: auto auto auto 3px;
  top: calc(50% - 4px);
  width: 6px;
  height: 6px;
  border: 1px solid var(--echo-accent);
  box-shadow: 0 0 8px var(--echo-line);
  border-radius: 50%;
  animation: echo-station-focus .41s cubic-bezier(.21,.72,.27,1) both;
}
html[data-echo-role="navigator"] :--echo-sidebar :--echo-session-row:--echo-session-selected {
  box-shadow: inset 2px 0 var(--echo-accent);
  border-radius: 2px 17px 17px 2px;
  background-image: repeating-linear-gradient(90deg,var(--echo-faint) 0 1px,transparent 1px 7px);
  background-size: 38px 4px;
  background-position: right bottom;
  background-repeat: no-repeat;
}
html[data-echo-role="navigator"] :--echo-sidebar :--echo-session-row:--echo-session-selected::after {
  width: 100%;
  background: linear-gradient(95deg, transparent 2%, var(--echo-faint) 26%, transparent 58%);
  animation: echo-station-pass .54s ease-out both;
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-session-row {
  border-radius: 4px;
  corner-shape: bevel;
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-session-row:--echo-session-selected {
  box-shadow: inset 2px 0 var(--echo-line), inset 0 -3px #100a074c, inset 0 1px var(--echo-faint);
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-session-row:--echo-session-selected::after {
  inset: calc(50% - 2px) auto auto 4px;
  width: 8px;
  height: 4px;
  background: var(--echo-accent);
  box-shadow: 0 0 8px var(--echo-line);
  transform-origin: left;
  animation: echo-station-latch .34s ease-out both;
}
html[data-echo-role] :--echo-sidebar :--echo-sidebar-footer {
  border-top: 1px solid var(--echo-faint);
  background: linear-gradient(0deg,color-mix(in srgb,var(--echo-sheet) 40%,transparent),transparent);
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-sidebar-footer {
  background: color-mix(in srgb,var(--echo-sheet) 37%,transparent);
  box-shadow: inset 0 3px var(--echo-faint);
}
html[data-echo-role="listener"] :--echo-sidebar :--echo-new-session {
  background: var(--echo-glass);
  box-shadow: inset 0 0 0 1px var(--echo-faint);
}
html[data-echo-role="navigator"] :--echo-sidebar :--echo-new-session {
  background: repeating-linear-gradient(90deg,var(--echo-faint) 0 1px,transparent 1px 5px) right 11px center / 32px 6px no-repeat,
    var(--echo-glass);
  box-shadow: inset 2px 0 var(--echo-line), inset 0 0 0 1px var(--echo-faint);
}
html[data-echo-role="weaver"] :--echo-sidebar :--echo-new-session {
  box-shadow: inset 0 -4px #08070b53, inset 0 0 0 1px var(--echo-line);
}
html[data-echo-role] :--echo-sidebar :--echo-new-session:active {
  box-shadow: inset 0 2px 6px #07091476, inset 0 0 0 1px var(--echo-line);
}
html[data-echo-role] [data-composer-card] {
  position: relative;
  isolation: isolate;
  background-image: linear-gradient(120deg,color-mix(in srgb,var(--echo-sheet) 43%,transparent) 0%,transparent 66%);
}
html[data-echo-role] [data-composer-card]::before,
html[data-echo-role] [data-composer-card]::after {
  content: '';
  position: absolute;
  z-index: -1;
  pointer-events: none;
  inset: 0;
  border-radius: inherit;
}
html[data-echo-role="listener"] [data-composer-card] { --echo-card-shadow: inset 0 1px var(--echo-faint), inset 0 -8px 20px #0205123c, 0 14px 34px #08101946; }
html[data-echo-role="listener"] [data-composer-card]::before {
  background: var(--echo-sand) 72% 53% / 112% auto no-repeat;
  mask-image: linear-gradient(119deg,transparent 12%,#0005 38%,#000 77%);
  opacity: .88;
  animation: echo-composer-sand 16s -5s ease-in-out infinite alternate;
}
@keyframes echo-composer-sand {
  from { background-position: 19% 60%; opacity: .76; }
  to { background-position: 86% 36%; opacity: 1; }
}
html[data-echo-role="listener"] [data-composer-card]::after {
  inset: 8% 6% 12% 42%;
  background:
    radial-gradient(circle at 8% 70%,#dfebff8a 0 .5px,transparent 2px),
    radial-gradient(circle at 21% 36%,#dfebffbe 0 .7px,#96c5fe44 2px,transparent 5px),
    radial-gradient(circle at 54% 57%,#f4dfbfcb 0 .5px,#bcbff554 1.7px,transparent 7px),
    radial-gradient(circle at 66% 22%,#d3e7ffa1 0 .85px,transparent 3px),
    radial-gradient(circle at 83% 52%,#d5e5fdcf 0 .75px,#92b9f53d 2.4px,transparent 8px),
    radial-gradient(circle at 94% 39%,#f2dcb88a 0 1px,transparent 3px);
  animation: echo-sand-near 7.5s -4s ease-in-out infinite alternate;
}
@keyframes echo-sand-near { from { transform: translate(-9px,3px); opacity: .47; } to { transform: translate(13px,-6px); opacity: .95; } }
html[data-echo-role="navigator"] [data-composer-card]::before {
  background: radial-gradient(ellipse 85% 170% at 75% -69%,transparent 69%,#efb3a14a 70%,transparent 72%,#e8a77b35 74%,transparent 77%),
    radial-gradient(ellipse 66% 90% at 96% 100%,#b764651c,transparent 74%);
  mask-image: linear-gradient(114deg,transparent 27%,#000 76%);
  animation: echo-composer-orbit 8s -2s ease-in-out infinite alternate;
}
@keyframes echo-composer-orbit {
  from { opacity: .53; background-position: -14px -4px, 0 0; }
  to { opacity: 1; background-position: 17px 7px, 0 0; }
}
html[data-echo-role="navigator"] [data-composer-card]::after {
  inset: 41% 8% 42% 30%;
  background: linear-gradient(90deg,transparent 0,#e19b7840 45%,#ffd6adbe 91%,transparent 100%) 0 50% / 79px 1px no-repeat,
    radial-gradient(ellipse 57px 8px at 75px 50%,#ef9e603b,transparent);
  mask-image: linear-gradient(92deg,transparent,#000 25% 76%,transparent);
  animation: echo-copper-pulse 6.6s -3.4s ease-in-out infinite;
}
@keyframes echo-copper-pulse {
  0%, 14% { background-position: -80px 50%, -80px 50%; opacity: 0; }
  40% { opacity: .87; }
  72%, 100% { background-position: 113% 50%, 113% 50%; opacity: 0; }
}
html[data-echo-role="weaver"] [data-composer-card]::before {
  background: repeating-linear-gradient(128deg,transparent 0 6px,#c9c7a62e 7px,#090f1466 8px,transparent 9px 14px),
    linear-gradient(100deg,transparent 64%,#839f9b26 100%);
  mask-image: linear-gradient(113deg,transparent 5%,#0002 27%,transparent 44% 66%,#000 100%);
  corner-shape: bevel;
}
html[data-echo-role="weaver"] [data-composer-card]::after {
  inset: auto 9% 10% 44%;
  height: 8px;
  background: radial-gradient(ellipse 49px 5px at 26px 4px,#f0ce88b3 0,#cbb3783b 38%,transparent) 0 center / 73px 8px no-repeat,
    repeating-linear-gradient(90deg,#c4b48c70 0 3px,transparent 3px 14px) 0 center / auto 1px no-repeat;
  mask-image: linear-gradient(90deg,transparent,#000 18% 80%,transparent);
  animation: echo-gold-power 5.4s -2.3s linear infinite;
}
@keyframes echo-gold-power {
  0%, 7% { background-position: 0 50%,0 50%; opacity: .48; }
  53% { opacity: .96; }
  83%, 100% { background-position: 100% 50%,0 50%; opacity: .48; }
}
.echo-composer-ambience {
  position: absolute;
  inset: 0;
  z-index: 0;
  display: none;
  overflow: hidden;
  border-radius: inherit;
  corner-shape: inherit;
  pointer-events: none;
}
html[data-echo-role] .echo-composer-ambience { display: block; }
.echo-composer-ambience::before {
  position: absolute;
  inset: 0;
  content: '';
  pointer-events: none;
  border-radius: inherit;
  corner-shape: inherit;
  padding: 1px;
  background: linear-gradient(124deg,var(--echo-rim-bright),transparent 19%,var(--echo-rim-faint) 45%,var(--echo-rim-bright) 74%,transparent 98%);
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
.echo-composer-ambience::after {
  position: absolute;
  inset: 3px;
  content: '';
  pointer-events: none;
  border-radius: inherit;
  corner-shape: inherit;
  padding: 1px;
  background: linear-gradient(155deg,var(--echo-rim-faint),transparent 22% 77%,var(--echo-rim-bright));
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
html[data-echo-role] [data-composer-card]:focus-within .echo-composer-ambience::before {
  background: linear-gradient(116deg,var(--echo-rim-bright),var(--echo-rim-faint) 24% 55%,var(--echo-accent) 88%);
}
html[data-echo-role="navigator"] .echo-composer-ambience::after {
  inset: 4px 8px 3px;
  background: linear-gradient(90deg,var(--echo-rim-bright),transparent 18% 67%,var(--echo-rim-bright));
}
html[data-echo-role="weaver"] .echo-composer-ambience::before { padding: 2px; }
html[data-echo-role="weaver"] .echo-composer-ambience::after {
  inset: 4px 6px;
  background: linear-gradient(108deg,var(--echo-rim-bright) 0 4%,var(--echo-rim-recess) 4% 91%,var(--echo-rim-bright) 91%);
}
html[data-echo-role] [data-composer-card] > :not(.echo-composer-ambience,[data-composer-overlay]) {
  z-index: 1;
}
html[data-echo-role] [data-composer-overlay] { z-index: 2; }
.echo-composer-ambience > i { position: absolute; display: block; }
.echo-composer-rail {
  position: absolute;
  inset: 4px 3% 31px 30%;
  min-height: 42px;
  overflow: hidden;
  --echo-current: #aec9f2;
  --echo-current-halo: #5573c573;
  --echo-current-deep: #575cc452;
  mask-image: linear-gradient(90deg,transparent,#000 19% 92%,transparent);
}
.echo-composer-rail > i {
  position: absolute;
  inset: 0 auto auto 10%;
  width: 68%;
  height: 100%;
  background: radial-gradient(ellipse 49% 23% at 48% 49%,var(--echo-current-halo),transparent 96%),
    radial-gradient(ellipse 23% 5% at 52% 49%,var(--echo-current),transparent 100%),
    radial-gradient(ellipse 41% 26% at 39% 60%,var(--echo-current-deep),transparent 100%),
    radial-gradient(circle at 54% 49%,var(--echo-current) 0 1.4px,transparent 4px);
  rotate: -8deg;
  animation: echo-input-edge-flow 3.4s -1.12s ease-in-out infinite alternate;
}
.echo-composer-rail > i + i {
  inset-block-start: 6px;
  background: radial-gradient(ellipse 30px 1.4px at 42% 18%,var(--echo-current),transparent),
    radial-gradient(ellipse 16px 1.6px at 32% 52%,var(--echo-current),transparent),
    radial-gradient(circle at 61% 60%,var(--echo-current) 0 1.4px,var(--echo-current-halo) 2.6px,transparent 6px);
  animation-delay: -2.2s;
  animation-duration: 3.8s;
}
html[data-echo-role="navigator"] .echo-composer-rail { --echo-current: #eec29d; --echo-current-halo: #d7895c69; --echo-current-deep: #925e8050; }
html[data-echo-role="navigator"] .echo-composer-rail > i { rotate: 6deg; animation-direction: alternate-reverse; }
html[data-echo-role="weaver"] .echo-composer-rail { --echo-current: #efd992; --echo-current-halo: #b69a5d74; --echo-current-deep: #568d775e; }
html[data-echo-role="weaver"] .echo-composer-rail > i {
  rotate: 0deg;
  animation-timing-function: steps(16,end);
}
html[data-echo-role="weaver"] .echo-composer-rail > i:first-child {
  background: radial-gradient(ellipse 30% 23% at 56% 50%,var(--echo-current-halo),transparent 98%),
    repeating-linear-gradient(90deg,transparent 0 9px,var(--echo-current) 9px 14px,transparent 14px 22px) center / 43% 2px no-repeat,
    radial-gradient(ellipse 45% 26% at 41% 50%,var(--echo-current-deep),transparent);
}
@keyframes echo-input-edge-flow {
  from { transform: translateX(-26%); opacity: .63; }
  45%,69% { opacity: .94; }
  to { transform: translateX(59%); opacity: .72; }
}
html[data-echo-role="listener"] .echo-composer-ambience > i:first-child {
  inset: 6% -8% 13% 23%;
  background: radial-gradient(ellipse at 78% 57%,#88aef64e 0,transparent 56%),radial-gradient(ellipse at 46% 58%,#b791d649 0,transparent 47%);
  animation: echo-composer-cloud 7s ease-in-out infinite alternate;
}
html[data-echo-role="listener"] .echo-composer-ambience > i:nth-child(2) {
  inset: 26% 10% auto auto;
  width: 106px;
  height: 1px;
  background: linear-gradient(90deg,transparent,#c0c9fb9c 82%,#e1edff);
  animation: echo-composer-meteor 5s -1s ease-out infinite;
}
html[data-echo-role="navigator"] .echo-composer-ambience > i:first-child {
  inset: -47% -24% 0 25%;
  border: 1px solid #faa97a8c;
  border-radius: 50%;
  mask-image: linear-gradient(90deg,transparent,#000 52%,transparent 90%);
  animation: echo-composer-cloud 6s ease-in-out infinite alternate;
}
html[data-echo-role="navigator"] .echo-composer-ambience > i:nth-child(2) {
  inset: 22% 19% 19% 32%;
  background: radial-gradient(circle at 22% 56%,#f4c9a8 0 .65px,transparent 2px),
    radial-gradient(circle at 51% 72%,#eaa88e 0 .8px,transparent 3px),radial-gradient(circle at 78% 47%,#f6d6b7 0 .7px,transparent 3px);
  animation: echo-composer-contact 6.1s ease-in-out infinite alternate;
}
html[data-echo-role="weaver"] .echo-composer-ambience > i:first-child {
  inset: 15% -10% 20% 23%;
  background: linear-gradient(118deg,transparent 31%,#82b9ae31 49%,#ced8a833 56%,transparent 65%);
  animation: echo-composer-cloud 6.4s ease-in-out infinite alternate;
}
html[data-echo-role="weaver"] .echo-composer-ambience > i:nth-child(2) {
  inset: 15% 4% 21% 58%;
  background: radial-gradient(circle at 19% 71%,#ead49ccf 0 .7px,transparent 2.6px),
    radial-gradient(circle at 47% 35%,#dbddacbb 0 .75px,transparent 2.6px),radial-gradient(circle at 83% 62%,#edd7a2d9 0 .65px,transparent 3px);
  animation: echo-composer-contact 2.8s -1s steps(4, end) infinite alternate;
}
.echo-composer-trace {
  inset: auto 19% 10px 33%;
  height: 5px;
  background: linear-gradient(90deg,transparent,color-mix(in srgb,var(--echo-accent) 37%,transparent) 25%,var(--echo-accent) 92%,transparent) 0 50% / 74px 1px no-repeat,
    radial-gradient(ellipse 29px 3px at 43px 50%,var(--echo-line),transparent) 0 center / 74px 5px no-repeat;
  mask-image: linear-gradient(90deg,transparent,#000 18% 82%,transparent);
  animation: echo-composer-trace 4.6s -1.2s linear infinite;
  opacity: .66;
}
html[data-echo-role="navigator"] .echo-composer-trace { animation-duration: 3.9s; }
html[data-echo-role="weaver"] .echo-composer-trace { animation-timing-function: steps(12,end); animation-duration: 3.7s; }
@keyframes echo-composer-trace {
  from { opacity: .18; background-position: -74px 50%,-74px 50%; }
  27%,73% { opacity: .87; }
  to { opacity: .10; background-position: calc(100% + 64px) 50%,calc(100% + 64px) 50%; }
}
@keyframes echo-composer-cloud { from { transform: translateX(-16%); opacity: .51; } to { transform: translateX(12%); opacity: .95; } }
@keyframes echo-composer-contact { from { transform: translateY(2px); opacity: .24; } to { transform: translateY(-4px); opacity: .82; } }
@keyframes echo-composer-meteor {
  0%, 15% { transform: translate(76px,-15px) rotate(-17deg); opacity: 0; }
  24% { opacity: .73; }
  42%, 100% { transform: translate(-152px,54px) rotate(-17deg); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  html[data-echo-role] :is(.echo-composer-ambience i,.echo-side-instruments i),
  html[data-echo-role] .echo-side-instruments::before { animation: none; }
}
html[data-echo-role][data-echo-quiet] :is(.echo-composer-ambience i,.echo-side-instruments i),
html[data-echo-role][data-echo-quiet] .echo-side-instruments::before { animation: none; }
html[data-echo-role][data-echo-quiet] .echo-composer-rail { opacity: .47; }
@media (prefers-reduced-transparency: reduce) {
  html[data-echo-role] .echo-composer-ambience { display: none; }
}
html[data-echo-role="navigator"] [data-composer-card] :--echo-modes {
  border-top: 1px solid var(--echo-faint);
  background: linear-gradient(90deg,transparent, color-mix(in srgb,var(--echo-accent) 8%,transparent) 80%,transparent);
}
html[data-echo-role="weaver"] [data-composer-card] :--echo-modes {
  border-top: 1px solid var(--echo-line);
  box-shadow: inset 0 2px var(--echo-faint);
}
html[data-echo-role] [data-composer-card] :is(:--echo-model,:--echo-permission,:--echo-add) {
  background-color: color-mix(in srgb,var(--echo-controls) 56%,transparent);
  box-shadow: inset 0 0 0 1px var(--echo-faint);
}
html[data-echo-role="weaver"] [data-composer-card] :is(:--echo-model,:--echo-permission,:--echo-add) {
  background-color: var(--echo-glass);
  box-shadow: inset 0 -3px #120d0b55, inset 0 0 0 1px var(--echo-faint);
}
html[data-echo-role="navigator"] [data-composer-card] :is(:--echo-model,:--echo-permission) {
  background-image: repeating-linear-gradient(90deg,var(--echo-faint) 0 1px,transparent 1px 6px);
  background-position: 12px bottom;
  background-size: 35px 4px;
  background-repeat: no-repeat;
}
html[data-echo-role="listener"] [data-composer-card] :--echo-send {
  box-shadow: inset 0 0 0 3px var(--echo-line), 0 0 0 1px var(--echo-faint);
}
html[data-echo-role] [data-composer-card] :--echo-send:disabled {
  color: color-mix(in srgb,var(--echo-accent) 51%,var(--dsw-alias-label-secondary));
  background-color: color-mix(in srgb,var(--echo-controls) 69%,transparent);
}
html[data-echo-role] [data-composer-card] :is(:--echo-send,:--echo-add,:--echo-model,:--echo-permission):active {
  box-shadow: inset 0 2px 4px #08070c66, 0 0 0 1px var(--echo-line);
}
@keyframes echo-station-focus {
  from { transform: scale(1.95); opacity: .28; }
  to { transform: scale(1); opacity: 1; }
}
@keyframes echo-station-pass {
  from { transform: translateX(-18%); opacity: .7; }
  to { transform: translateX(18%); opacity: 0; }
}
@keyframes echo-station-latch {
  from { transform: scaleX(.1); opacity: .20; }
  to { transform: scaleX(1); opacity: 1; }
}
html[data-echo-arrival] :--echo-sidebar :is(:--echo-brand, :--echo-sidebar-navigation, :--echo-workspace-header),
html[data-echo-arrival] [data-composer-card] {
  animation: echo-panel-arrive .52s calc(var(--echo-host-uncover) + 28ms) ease-out both;
}
html[data-echo-arrival="weaver"] :--echo-sidebar :--echo-sidebar-navigation { animation-delay: calc(var(--echo-host-uncover) + 150ms); }
html[data-echo-arrival="weaver"] :--echo-sidebar :--echo-workspace-header { animation-delay: calc(var(--echo-host-uncover) + 260ms); }
html[data-echo-arrival="navigator"] [data-composer-card] { animation-delay: calc(var(--echo-host-uncover) + 180ms); }
@keyframes echo-panel-arrive {
  from { filter: brightness(.72); opacity: .52; }
  to { filter: none; opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  html[data-echo-role] :--echo-sidebar :is(:--echo-panel-button,:--echo-new-session) { transition: none; }
  html[data-echo-role="listener"] :--echo-sidebar :is(:--echo-panel-button,:--echo-new-session):is(:hover,:focus-visible) { translate: none; }
  html[data-echo-role] :--echo-sidebar :--echo-session-row:--echo-session-selected::after {
    animation-duration: 0.01ms;
  }
  html[data-echo-arrival] :--echo-sidebar :is(:--echo-brand,:--echo-sidebar-navigation,:--echo-workspace-header),
  html[data-echo-arrival] [data-composer-card] { animation: none; }
  html[data-echo-role] .echo-side-atmosphere > i,
  html[data-echo-role] .echo-side-observatory i,
  html[data-echo-role] .echo-side-atmosphere::after,
  html[data-echo-role] [data-composer-card]::before,
  html[data-echo-role] [data-composer-card]::after { animation: none; }
  html[data-echo-role] :is(.echo-side-edge,.echo-side-meteor) { opacity: 0; }
}
html[data-echo-role][data-echo-quiet] .echo-side-atmosphere > i,
html[data-echo-role][data-echo-quiet] .echo-side-observatory i,
html[data-echo-role][data-echo-quiet] .echo-side-atmosphere::after,
html[data-echo-role][data-echo-quiet] [data-composer-card]::before,
html[data-echo-role][data-echo-quiet] [data-composer-card]::after { animation: none; }
html[data-echo-role][data-echo-quiet] :is(.echo-side-edge,.echo-side-meteor) { opacity: 0; }
@media (prefers-reduced-transparency: reduce) {
  html[data-echo-role] :--echo-frame :is(:--echo-sidebar, :--echo-header, [data-composer-card]) {
    background-color: var(--echo-sheet);
    backdrop-filter: none;
  }
  html[data-echo-role] [data-composer-card]::before,
  html[data-echo-role] [data-composer-card]::after { opacity: .35; animation: none; }
}

.echo-switch-relay,
.echo-switch-previous {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.echo-switch-relay { z-index: 20; }
.echo-switch-previous { z-index: -1; }
html[data-echo-switching] :is(:--echo-sidebar,:--echo-header,[data-composer-card],:--echo-session-row,:--echo-new-session) {
  transition: border-color .48s ease, background-color .46s ease, box-shadow .45s ease, border-radius .46s ease;
}

[data-conversation-header-corner] > .echo-workbench-trigger { order: -1; margin-inline-end: 7px; }
:--echo-header:has(> .echo-workbench-trigger[data-fallback]) { position: relative; }
.echo-workbench-trigger[data-fallback] { position: absolute; inset-block-start: 4px; inset-inline-end: 12px; }
.echo-workbench-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 26px;
  white-space: nowrap;
  padding: 3px 9px;
  background: color-mix(in srgb,var(--echo-controls,var(--dsw-alias-bg-layer-2)) 82%,transparent);
  border: 1px solid var(--echo-edge,var(--dsw-alias-border-l2));
  border-radius: 7px;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.3;
  cursor: pointer;
  -webkit-app-region: no-drag;
}
.echo-workbench-trigger i {
  width: 12px;
  height: 12px;
  background: radial-gradient(circle,var(--echo-accent,currentColor) 0 1px,transparent 1.6px);
  border: 1px solid var(--echo-accent,currentColor);
  border-radius: 50%;
  transform: rotate(-33deg) scaleY(.68);
}
.echo-workbench-trigger:hover,
.echo-workbench-trigger[aria-expanded="true"] { border-color: var(--echo-accent,var(--dsw-alias-label-secondary)); }
.echo-workbench-trigger:focus-visible,
.echo-workbench-menu button:focus-visible { outline: 2px solid var(--echo-accent,var(--dsw-alias-label-secondary)); outline-offset: 2px; }
.echo-workbench-menu {
  position: fixed;
  z-index: 2147482990;
  width: min(284px, calc(100vw - 16px));
  max-height: calc(100vh - 62px);
  overflow: auto;
  padding: 14px;
  box-sizing: border-box;
  border: 1px solid var(--echo-edge,var(--dsw-alias-border-l2));
  border-radius: 15px;
  color: var(--dsw-alias-label-primary);
  background: var(--echo-base,var(--dsw-alias-bg-layer-2,#202329));
  box-shadow: 0 20px 60px #08091365;
  font: 13px/1.35 system-ui,"Microsoft YaHei UI",sans-serif;
  -webkit-app-region: no-drag;
}
.echo-workbench-menu > strong { display: block; margin: 0 0 10px 2px; font-size: 15px; }
.echo-workbench-menu .echo-workbench-choices { display: grid; gap: 4px; }
.echo-workbench-menu button {
  color: inherit;
  font: inherit;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 7px;
  cursor: pointer;
}
.echo-workbench-menu .echo-workbench-choices button {
  display: grid;
  grid-template-columns: 31px 1fr auto;
  gap: 9px;
  align-items: center;
  text-align: start;
  padding: 8px;
}
.echo-workbench-menu .echo-workbench-choices .echo-default-workbench { display: block; padding-inline-start: 16px; }
.echo-workbench-menu .echo-workbench-choices button[aria-pressed="true"] {
  background: var(--echo-sheet,var(--dsw-alias-bg-layer-3,#31353d));
  border-color: var(--echo-edge,var(--dsw-alias-border-l2));
}
.echo-workbench-menu button:hover { border-color: var(--echo-accent,var(--dsw-alias-label-secondary)); }
.echo-workbench-menu small { color: var(--dsw-alias-label-secondary); font-size: 11px; }
.echo-workbench-choices [data-choice] > i {
  display: grid; place-items: center;
  width: 29px; height: 29px; margin-inline: auto;
  border: 1px solid var(--echo-icon-edge); border-radius: 8px;
  background: radial-gradient(circle at 42% 28%,var(--echo-icon-light),var(--echo-icon-base));
}
.echo-workbench-choices [data-choice] > i img { inline-size: 19px; block-size: 19px; }
.echo-workbench-choices [data-choice="listener"] { --echo-icon-edge: #6085c187; --echo-icon-light: #193b71; --echo-icon-base: #09182f; }
.echo-workbench-choices [data-choice="navigator"] { --echo-icon-edge: #b38a7987; --echo-icon-light: #60394e; --echo-icon-base: #2b192c; }
.echo-workbench-choices [data-choice="weaver"] { --echo-icon-edge: #ba9f6683; --echo-icon-light: #345747; --echo-icon-base: #172c27; }
.echo-workbench-options { display: grid; gap: 8px; border-top: 1px solid var(--echo-edge,var(--dsw-alias-border-l2)); margin-top: 9px; padding: 12px 2px 1px; }
.echo-workbench-options label { display: flex; gap: 8px; align-items: center; }
.echo-glass-setting { justify-content: space-between; }
.echo-glass-setting input { inline-size: min(112px, 45%); accent-color: var(--echo-accent,var(--dsw-alias-label-secondary)); }
.echo-workbench-options button { justify-self: start; padding: 5px 8px; border-color: var(--echo-edge,var(--dsw-alias-border-l2)); }

.echo-host-player {
  position: fixed;
  z-index: 2147483000;
  inset: 0;
  background: #010205;
  overflow: hidden;
  -webkit-app-region: no-drag;
}
.echo-host-player iframe { display: block; width: 100%; height: 100%; border: 0; }
html[data-echo-startup-pending] body { background: #010205; }
html[data-echo-startup-pending]:not(:has([role="dialog"],dialog[open])) :--echo-frame { visibility: hidden; }
.echo-host-player[data-handoff] { visibility: hidden; pointer-events: none; }
.echo-host-player .echo-exit-player {
  position: absolute;
  left: 18px;
  top: 12px;
  padding: 6px 9px;
  max-inline-size: calc(100% - 36px);
  color: #dbe5ee;
  background: #010205d9;
  border: 1px solid #8ca6bc49;
  border-radius: 5px;
  font: 12px/1.3 "Segoe UI", "Microsoft YaHei UI", sans-serif;
  cursor: pointer;
}
html[data-echo-playing] [data-windows-menu] { visibility: hidden; }
.echo-workbench-settings { display: grid; gap: 14px; padding-block: 16px; }
.echo-workbench-settings h3, .echo-workbench-settings p { margin: 0; }
.echo-workbench-settings p { color: var(--dsw-alias-label-secondary); }
.echo-workbench-settings > div { display: flex; gap: 8px; flex-wrap: wrap; }
.echo-workbench-settings button {
  padding: 6px 12px;
  color: var(--dsw-alias-label-primary);
  background: var(--echo-controls,var(--dsw-alias-bg-layer-2));
  border: 1px solid var(--echo-edge,var(--dsw-alias-border-l2));
  border-radius: 7px;
  cursor: pointer;
}
.echo-workbench-settings button[aria-pressed="true"] { border-color: var(--echo-accent,var(--dsw-alias-state-business-primary)); }
.echo-workbench-settings label { display: flex; gap: 8px; align-items: center; }
`;

  // src/client.js
  var FRAME_ORIGIN = "http://127.0.0.1:3144";
  var ROLE_KEY = "echo-archive:role";
  var MOTION_KEY = "echo-archive:background-motion";
  var AUTOPLAY_KEY = "echo-archive:autoplay";
  var GLASS_KEY = "echo-archive:glass";
  var STARTED_KEY = "echo-archive:startup-shown";
  var MARKS = {
    listener: '<path d="M1.8 12c5.4-7.9 14.8-7.9 20.4 0-5.6 7.9-15 7.9-20.4 0Z"/><path opacity=".55" d="M5.6 6.6a9 9 0 0 1 12.8 0M5.6 17.4a9 9 0 0 0 12.8 0"/><circle cx="12" cy="12" r="3.1"/><path d="M12 10.8v2.4m-1.2-1.2h2.4"/>',
    navigator: '<circle cx="12" cy="12" r="5.7"/><ellipse cx="12" cy="12" rx="10.8" ry="3.65" transform="rotate(-33 12 12)"/><path opacity=".62" d="M13.8 3.9a8.4 8.4 0 0 1 5.4 3.5M4.7 16.7a8.4 8.4 0 0 0 5.5 3.4"/><circle cx="18.6" cy="6.65" r=".96" fill="currentColor" stroke="none"/>',
    weaver: '<path d="m12 3.6 5.4 3.1v6.2L12 16l-5.4-3.1V6.7L12 3.6Z"/><path d="m6.6 6.7 5.4 3.1 5.4-3.1M12 9.8V16m-8 2.3v-3.7m0 3.7 5 2.9m10.9-2.9v-3.7m0 3.7-5 2.9"/><path opacity=".61" d="M1.8 16.4h3.7m13 0h3.7m-10.2 1.4v4.6"/>'
  };
  var markSource = (role, ink = "black") => "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" color="${ink}" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${MARKS[role]}</svg>`
  );
  var choiceMarks = Object.fromEntries(Object.entries({ listener: "#b8d4ff", navigator: "#fac2a7", weaver: "#e9d49d" }).map(([role, ink]) => [role, markSource(role, ink)]));
  var modules = {
    "AppFrame": ["layout", { frame: "frame", center: "centerCol", sidebar: "sidebarCol" }],
    "SidebarRoot": ["sidebar", {
      "new-session": "newSession",
      "panel-button": "panelRow",
      "panel-active": "panelEntryActive",
      "brand-mark": "brandMark",
      "brand": "brand",
      "rail-mark": "railMark",
      "sidebar-root": "root",
      "sidebar-footer": "footArea",
      "sidebar-navigation": "panelList"
    }],
    "WorkspaceBrowser": ["workspace", { "workspace-list": "listArea", "workspace-header": "sectionHeader", "workspace-tree": "treeBody" }],
    "Rows": ["workspace", { "session-row": "sessionRow", "session-selected": "selected", "project-row": "projectRow", "session-title": "title" }],
    "ConversationRoot": ["conversation", { "conversation-root": "root", "composer-hero": "composerHero", header: "header" }],
    "InputBar": ["conversation", { send: "primary", add: "add", placeholder: "placeholder", modes: "modes" }],
    "UserText": ["conversation", { "user-text": "root" }],
    "ModelSelect": ["model-selection", { model: "trigger" }],
    "PermissionSelect": ["permission-presets", { permission: "trigger" }]
  };
  function resolveHostParts() {
    const selectors = /* @__PURE__ */ new Map();
    for (const [file, [plugin, parts]] of Object.entries(modules)) {
      const ns = `@deepseek-ai/dsh-client-ui-${plugin}/${file}.module.css`;
      const css = document.head.querySelector(`style[data-plugin-css="${ns}"]`)?.textContent ?? "";
      for (const [target, name] of Object.entries(parts)) {
        const selector = css.match(new RegExp(`\\.[a-zA-Z0-9_-]+_${name}(?![a-zA-Z0-9_-])`))?.[0];
        if (selector) selectors.set(target, selector);
      }
    }
    return selectors;
  }
  function getPreference(name) {
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  }
  function storePreference(name, value) {
    try {
      if (value === null) localStorage.removeItem(name);
      else localStorage.setItem(name, value);
    } catch {
    }
  }
  function captionMode() {
    const inactive = { tone() {
    }, restore() {
    } };
    if (!document.documentElement.hasAttribute("data-windows-titlebar")) return inactive;
    const probe = [...document.body.children].find((node) => node.localName === "span" && node.style.position === "fixed" && node.style.visibility === "hidden" && node.style.backgroundColor === "var(--dsw-specific-sidebar-fill)" && node.style.color === "var(--dsw-alias-label-primary)");
    if (!probe) return inactive;
    const style = document.createElement("style");
    probe.setAttribute("data-echo-caption-probe", "");
    function tone2(light) {
      const color = light ? "#fbfbfa" : "#010205";
      style.textContent = `body > [data-echo-caption-probe] { background-color:${color} !important; color:${color} !important; }`;
    }
    tone2(false);
    document.head.append(style);
    return { tone: tone2, restore() {
      probe.removeAttribute("data-echo-caption-probe");
      style.remove();
    } };
  }
  function hostFrame() {
    return document.querySelector("[data-shell-overlay]")?.parentElement;
  }
  window.__ModuleLoader__.load({
    id: "dsh-echo-archive",
    factory: (require2) => {
      const React = require2("react");
      const { createPortal } = require2("react-dom");
      const h = React.createElement;
      const subscribers = /* @__PURE__ */ new Set();
      const saved = getPreference(ROLE_KEY);
      const savedGlass = Number(getPreference(GLASS_KEY) ?? 50);
      let selected = Object.hasOwn(workbenches, saved) ? saved : null;
      let snapshot = {
        role: selected,
        playing: false,
        handingOff: false,
        quiet: getPreference(MOTION_KEY) === "quiet",
        autoplay: getPreference(AUTOPLAY_KEY) !== "off",
        glass: Number.isFinite(savedGlass) ? Math.max(0, Math.min(100, savedGlass)) : 50,
        toolbar: null,
        sidebar: null,
        composers: []
      };
      let previousFocus, restoreCaption, restoreFrame, stopEntry, stopScene, sceneCanvas, sceneRole;
      let sceneObserver, styleObserver, styleNode, hostParts, stopSwitch, startupTimer;
      let startupShown = false;
      try {
        startupShown = sessionStorage.getItem(STARTED_KEY) === "yes";
      } catch {
      }
      const subscribe = (listener) => {
        subscribers.add(listener);
        return () => subscribers.delete(listener);
      };
      const read = () => snapshot;
      function update(part) {
        snapshot = { ...snapshot, ...part };
        if (Object.hasOwn(part, "quiet")) document.documentElement.toggleAttribute("data-echo-quiet", part.quiet);
        for (const listener of subscribers) listener();
      }
      function mountScene(origin) {
        const { role } = snapshot;
        const frame = hostFrame();
        if (origin === void 0 && role === sceneRole && sceneCanvas?.parentElement === frame) return;
        stopScene?.();
        sceneCanvas?.remove();
        sceneCanvas = null;
        sceneRole = null;
        if (!role || !frame) return;
        sceneCanvas = document.createElement("canvas");
        sceneCanvas.id = "echo-workbench-scene";
        sceneCanvas.setAttribute("aria-hidden", "true");
        frame.prepend(sceneCanvas);
        sceneRole = role;
        stopScene = animateRoleScene(sceneCanvas, role, {
          origin,
          coveredUntil: origin === void 0 ? void 0 : origin + ENTRY_UNCOVER_MS,
          light: () => !document.body.hasAttribute("data-ds-dark-theme"),
          quiet: () => snapshot.quiet && !snapshot.handingOff
        });
      }
      function setTheme(role, origin) {
        const html = document.documentElement;
        if (role) {
          html.dataset.echoRole = role;
          html.style.setProperty("--echo-brand-mark", `url("${markSource(role)}")`);
        } else {
          delete html.dataset.echoRole;
          html.style.removeProperty("--echo-brand-mark");
        }
        update({ role });
        mountScene(origin);
      }
      function enterPresentation() {
        if (restoreCaption) return;
        closeSwitch();
        previousFocus = document.activeElement;
        document.documentElement.dataset.echoPlaying = "";
        restoreCaption = captionMode();
        const frame = hostFrame();
        if (frame) {
          const inert = frame.inert;
          frame.inert = true;
          restoreFrame = () => {
            frame.inert = inert;
          };
        }
      }
      function leavePresentation() {
        stopEntry?.();
        stopEntry = null;
        update({ playing: false, handingOff: false });
        restoreFrame?.();
        restoreCaption?.restore();
        restoreFrame = restoreCaption = null;
        delete document.documentElement.dataset.echoPlaying;
        delete document.documentElement.dataset.echoArrival;
        document.documentElement.style.removeProperty("--echo-host-uncover");
        const focus = previousFocus;
        previousFocus = null;
        requestAnimationFrame(() => {
          if (!restoreCaption && focus?.isConnected) focus.focus({ preventScroll: true });
        });
      }
      function cancel() {
        if (snapshot.handingOff) setTheme(selected);
        leavePresentation();
      }
      function openOverlay() {
        if (snapshot.playing || snapshot.handingOff) return;
        startupShown = true;
        try {
          sessionStorage.setItem(STARTED_KEY, "yes");
        } catch {
        }
        enterPresentation();
        update({ playing: true });
      }
      function openWorkbench(role) {
        if (!Object.hasOwn(workbenches, role) || snapshot.handingOff) return;
        const origin = performance.now();
        enterPresentation();
        setTheme(role, origin);
        document.documentElement.dataset.echoArrival = role;
        document.documentElement.style.setProperty("--echo-host-uncover", `${ENTRY_UNCOVER_MS}ms`);
        stopEntry = playWorkbenchEntry(role, () => {
          selected = role;
          storePreference(ROLE_KEY, role);
          leavePresentation();
        }, { origin, onDark: () => restoreCaption?.tone(false) });
        update({ handingOff: true });
      }
      function closeSwitch() {
        stopSwitch?.();
        stopSwitch = null;
        delete document.documentElement.dataset.echoSwitching;
      }
      function switchWorkbench(role) {
        if (snapshot.playing || snapshot.handingOff || role !== null && !Object.hasOwn(workbenches, role)) return;
        closeSwitch();
        if (role === selected) return;
        const commit = () => {
          selected = role;
          storePreference(ROLE_KEY, role);
          setTheme(role);
        };
        const frame = hostFrame();
        if (!frame || matchMedia("(prefers-reduced-motion: reduce)").matches) {
          commit();
          return;
        }
        document.documentElement.dataset.echoSwitching = "";
        stopSwitch = playWorkbenchSwitch({ frame, previous: sceneCanvas, from: selected, to: role, commit, finish: closeSwitch });
      }
      function useSnapshot() {
        return React.useSyncExternalStore(subscribe, read);
      }
      function ArchiveTrigger({ close }) {
        React.useEffect(() => {
          openOverlay();
          close();
        }, []);
        return null;
      }
      function ArchiveOverlay() {
        const { playing, handingOff, toolbar, sidebar, composers } = useSnapshot();
        const frame = React.useRef(null);
        const closeButton = React.useRef(null);
        React.useEffect(() => {
          function onMessage(event) {
            if (event.source !== frame.current?.contentWindow || event.origin !== FRAME_ORIGIN) return;
            if (event.data?.type === "echo-archive:caption") restoreCaption?.tone(event.data.role === "light");
            if (event.data?.type === "echo-archive:cancel") cancel();
            if (event.data?.type === "echo-archive:role") openWorkbench(event.data.role);
            if (event.data?.type === "echo-archive:complete" && !snapshot.handingOff) openWorkbench(event.data.role);
          }
          function onKey(event) {
            if (event.key === "Escape" && (snapshot.playing || snapshot.handingOff)) {
              event.preventDefault();
              event.stopPropagation();
              cancel();
            }
          }
          window.addEventListener("message", onMessage);
          window.addEventListener("keydown", onKey, true);
          return () => {
            window.removeEventListener("message", onMessage);
            window.removeEventListener("keydown", onKey, true);
          };
        }, []);
        React.useEffect(() => {
          if (playing && !handingOff) closeButton.current?.focus({ preventScroll: true });
          if (handingOff) closeButton.current?.blur();
        }, [playing, handingOff]);
        const player = playing ? createPortal(h("div", {
          className: "echo-host-player",
          "data-handoff": handingOff ? "" : void 0,
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "\u56DE\u58F0\u6863\u6848"
        }, h("iframe", {
          ref: frame,
          title: "\u56DE\u58F0\u6863\u6848",
          src: `${FRAME_ORIGIN}/?host=dsh`,
          allow: "autoplay"
        }), h("button", {
          ref: closeButton,
          className: "echo-exit-player",
          type: "button",
          onClick: cancel
        }, "\u9000\u51FA\u56DE\u58F0\u6863\u6848 \xB7 Esc")), document.body) : null;
        return h(
          React.Fragment,
          null,
          toolbar && createPortal(h(WorkbenchMenu, { anchored: toolbar.hasAttribute("data-conversation-header-corner") }), toolbar),
          sidebar && createPortal(h(
            "div",
            { className: "echo-side-atmosphere", "aria-hidden": "true" },
            h("div", { className: "echo-side-instruments" }, h("i")),
            h("div", { className: "echo-side-observatory" }, h("i"), h("i"), h("i")),
            ...["edge", "dust", "meteor", "route"].map((name) => h("i", { key: name, className: `echo-side-${name}` }))
          ), sidebar),
          ...composers.map((composer, index) => createPortal(h(
            "div",
            { className: "echo-composer-ambience", "aria-hidden": "true" },
            h("i"),
            h("i"),
            h("i", { className: "echo-composer-trace" }),
            h("span", { className: "echo-composer-rail" }, h("i"), h("i"))
          ), composer, index)),
          player
        );
      }
      function WorkbenchChoices({ role, choose, decorate }) {
        return h(
          "div",
          { role: "group", className: "echo-workbench-choices", "aria-label": "\u5DE5\u4F5C\u53F0\u8EAB\u4EFD" },
          ...Object.entries(workbenches).map(([id, item]) => h("button", {
            key: id,
            type: "button",
            "data-choice": id,
            "aria-pressed": id === role,
            onClick: () => choose(id)
          }, decorate && h("i", { "aria-hidden": "true" }, h("img", { src: choiceMarks[id], alt: "" })), h("span", null, item.name), decorate && h("small", null, item.title))),
          h("button", {
            type: "button",
            className: "echo-default-workbench",
            "aria-pressed": !role,
            onClick: () => choose(null)
          }, "DSH \u9ED8\u8BA4\u5916\u89C2")
        );
      }
      function applyGlass(value) {
        document.documentElement.style.setProperty("--echo-glass-offset", `${(50 - value) * 0.26}%`);
      }
      function WorkbenchOptions({ quiet, autoplay, glass }) {
        return h(
          React.Fragment,
          null,
          h("label", { className: "echo-glass-setting" }, "\u9762\u677F\u901A\u900F\u5EA6", h("input", {
            type: "range",
            min: 0,
            max: 100,
            value: glass,
            onChange: (event) => {
              const glass2 = event.currentTarget.valueAsNumber;
              applyGlass(glass2);
              update({ glass: glass2 });
              storePreference(GLASS_KEY, String(glass2));
            }
          })),
          h("label", null, h("input", {
            type: "checkbox",
            checked: quiet,
            onChange: (event) => {
              const quiet2 = event.currentTarget.checked;
              update({ quiet: quiet2 });
              storePreference(MOTION_KEY, quiet2 ? "quiet" : null);
            }
          }), "\u9759\u6B62\u80CC\u666F"),
          h("label", null, h("input", {
            type: "checkbox",
            checked: autoplay,
            onChange: (event) => {
              const autoplay2 = event.currentTarget.checked;
              update({ autoplay: autoplay2 });
              storePreference(AUTOPLAY_KEY, autoplay2 ? null : "off");
            }
          }), "\u6253\u5F00 DSH \u65F6\u663E\u793A\u542F\u52A8\u754C\u9762")
        );
      }
      function WorkbenchMenu({ anchored }) {
        const { role, quiet, autoplay, glass, playing, handingOff } = useSnapshot();
        const [position, setPosition] = React.useState(null);
        const trigger = React.useRef(null);
        const panel = React.useRef(null);
        const id = React.useId();
        const open = !!position;
        const close = (restore = false) => {
          setPosition(null);
          if (restore) trigger.current?.focus({ preventScroll: true });
        };
        React.useEffect(() => {
          if (!open) return;
          panel.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
          const outside = (event) => {
            if (!panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) close();
          };
          const escape = (event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close(true);
            }
          };
          const resize = () => close();
          document.addEventListener("pointerdown", outside, true);
          window.addEventListener("keydown", escape, true);
          window.addEventListener("resize", resize);
          return () => {
            document.removeEventListener("pointerdown", outside, true);
            window.removeEventListener("keydown", escape, true);
            window.removeEventListener("resize", resize);
          };
        }, [open]);
        const show = () => {
          if (open) return close(true);
          const bounds = trigger.current.getBoundingClientRect();
          setPosition({ right: Math.max(8, window.innerWidth - bounds.right), top: bounds.bottom + 8 });
        };
        return h(
          React.Fragment,
          null,
          h("button", {
            ref: trigger,
            className: "echo-workbench-trigger",
            type: "button",
            "data-fallback": !anchored ? "" : void 0,
            "aria-controls": id,
            "aria-expanded": open,
            "data-window-no-drag": "",
            "aria-haspopup": "dialog",
            onClick: show,
            disabled: playing || handingOff
          }, h("i", { "aria-hidden": "true" }), "\u5DE5\u4F5C\u53F0"),
          open && createPortal(h(
            "section",
            {
              ref: panel,
              id,
              className: "echo-workbench-menu",
              role: "dialog",
              "aria-label": "\u5DE5\u4F5C\u53F0\u8BBE\u7F6E",
              style: position
            },
            h("strong", null, "\u5DE5\u4F5C\u53F0"),
            h(WorkbenchChoices, { role, decorate: true, choose: (value) => {
              close(true);
              switchWorkbench(value);
            } }),
            h(
              "div",
              { className: "echo-workbench-options" },
              h(WorkbenchOptions, { quiet, autoplay, glass }),
              h("button", { type: "button", onClick: () => {
                close(true);
                openOverlay();
              } }, "\u91CD\u64AD\u5F00\u573A")
            )
          ), document.body)
        );
      }
      function WorkbenchSettings() {
        const { role, quiet, autoplay, glass } = useSnapshot();
        return h(
          "section",
          { className: "echo-workbench-settings", "aria-label": "\u56DE\u58F0\u6863\u6848\u5DE5\u4F5C\u53F0" },
          h("h3", null, "\u56DE\u58F0\u6863\u6848"),
          h(WorkbenchChoices, { role, choose: switchWorkbench }),
          h(WorkbenchOptions, { quiet, autoplay, glass }),
          h("div", null, h("button", { type: "button", onClick: () => openOverlay() }, "\u91CD\u64AD\u56DE\u58F0\u6863\u6848")),
          h(
            "details",
            null,
            h("summary", null, "\u5929\u6587\u5F71\u50CF\u6765\u6E90"),
            ...Object.entries(workbenches).map(([id, item]) => h("p", { key: id }, `${item.title} \xB7 ${item.credit}`))
          )
        );
      }
      function apply(ctx) {
        document.documentElement.toggleAttribute("data-echo-quiet", snapshot.quiet);
        const materials2 = { sand: "star-sand.webp", helix: "helix.webp", disc: "black-hole.jpg", carina: "carina.webp" };
        for (const [key, file] of Object.entries(materials2)) {
          document.documentElement.style.setProperty(`--echo-${key}`, `url("${FRAME_ORIGIN}/assets/workbench/${file}")`);
        }
        applyGlass(snapshot.glass);
        function syncDom() {
          const frame = hostFrame();
          if (snapshot.role && !sceneCanvas?.isConnected) mountScene();
          const header = frame?.querySelector("[data-conversation-header-leading]")?.parentElement;
          const toolbar = header?.querySelector("[data-conversation-header-corner]") ?? header ?? null;
          const sidebarPart = hostParts.get("sidebar-root");
          const sidebar = sidebarPart ? frame?.querySelector(sidebarPart) ?? null : null;
          const composers = Array.from(frame?.querySelectorAll("[data-composer-card]") ?? []);
          const changed = composers.length !== snapshot.composers.length || composers.some((card, index) => card !== snapshot.composers[index]);
          if (toolbar !== snapshot.toolbar || sidebar !== snapshot.sidebar || changed) update({ toolbar, sidebar, composers });
        }
        function refreshStyles() {
          hostParts = resolveHostParts();
          const css = workbench_default + host_workbench_default.replace(/:--echo-([a-z-]+)/g, (_, part) => hostParts.get(part) ?? ":not(*)");
          if (styleNode.textContent !== css) styleNode.textContent = css;
          syncDom();
        }
        styleNode = document.createElement("style");
        styleNode.id = "echo-workbench-theme";
        refreshStyles();
        document.head.append(styleNode);
        styleObserver = new MutationObserver(refreshStyles);
        styleObserver.observe(document.head, { childList: true });
        sceneObserver = new MutationObserver(syncDom);
        sceneObserver.observe(document.body, { childList: true, subtree: true });
        prepareRoleScenes(`${FRAME_ORIGIN}/assets/workbench/`);
        setTheme(selected);
        ctx.slots.inject("shell.overlay", () => ctx.slots.register({
          name: "shell.overlay",
          id: "dsh-echo-archive-overlay",
          order: 910
        }, ArchiveOverlay));
        ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: "echo-archive" }, () => h(ArchiveTrigger, { close: () => ctx.layout.selectPanel(null) })));
        ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
          name: "sidebar.panellist",
          id: "echo-archive",
          order: 20,
          label: "\u56DE\u58F0\u6863\u6848"
        }, () => null));
        ctx.slots.inject("settings.general.item", () => ctx.slots.register({
          name: "settings.general.item",
          id: "echo-archive-workbench",
          order: 76
        }, WorkbenchSettings));
        function launchWhenReady() {
          const html = document.documentElement;
          if (startupShown || !snapshot.autoplay) {
            delete html.dataset.echoStartupPending;
            return;
          }
          const dialog = [...document.querySelectorAll('[role="dialog"], dialog[open]')].some((node) => node.getClientRects().length && getComputedStyle(node).visibility === "visible");
          if (!hostFrame() || dialog || document.hidden) {
            if (dialog) delete html.dataset.echoStartupPending;
            startupTimer = window.setTimeout(launchWhenReady, 400);
            return;
          }
          openOverlay();
          delete html.dataset.echoStartupPending;
        }
        if (snapshot.autoplay && !startupShown) {
          document.documentElement.dataset.echoStartupPending = "";
          startupTimer = window.setTimeout(launchWhenReady, selected ? 350 : 1550);
        }
        ctx.effect?.(() => () => {
          clearTimeout(startupTimer);
          closeSwitch();
          leavePresentation();
          setTheme(null);
          sceneObserver.disconnect();
          styleObserver.disconnect();
          styleNode.remove();
          document.documentElement.removeAttribute("data-echo-quiet");
          document.documentElement.removeAttribute("data-echo-startup-pending");
          for (const key of Object.keys(materials2)) document.documentElement.style.removeProperty(`--echo-${key}`);
          document.documentElement.style.removeProperty("--echo-glass-offset");
        }, "echo-archive: player and workbench cleanup");
      }
      return { apply, inject: ["slots", "layout"] };
    }
  });
})();
