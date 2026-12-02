// A small composited space scene, built from bundled NASA imagery and canvas
// lighting. The source photographs are clipped into the scene rather than
// placed as rectangular plates over the star field.
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const smooth = (a, b, value) => {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const BITE_TIME = 51.65;
const BITE_CONTACT = BITE_TIME + .20;
export const VORTEX_TIME = 52.65;
const VOID_TIME = 59.05;
export const RING_APPROACH = 40.75;
export const RELAY_OCCLUSION = 42.05;
export const RELAY_RETRY = 42.75;
export const RELAY_LOSS = 43.65;
const vortexRadius = (unit, time) => unit * (.008 + .235 * smooth(VORTEX_TIME, 58.1, time));
const tidalScars = [
  { offset: -.26, width: .098, depth: .084, release: 28.4 },
  { offset: -.035, width: .135, depth: .123, release: 30.2 },
  { offset: .215, width: .089, depth: .089, release: 32.6 },
];
const biteScars = [
  { angle: -.47, width: .39, depth: .33 },
  { angle: -.04, width: .41, depth: .64 },
  { angle: .38, width: .36, depth: .37 },
  { angle: .69, width: .24, depth: .19 },
];

function randomGenerator(seed) {
  let state = seed >>> 0;
  return () => ((state = (1664525 * state + 1013904223) >>> 0) / 4294967296);
}

// Time, horizontal position, height, approach, bank. Midpoints are fly-throughs;
// the final pose has zero velocity before the shot goes black.
const cameraRoute = [
  [0, -.35, -.21, -.36, -.045],
  [5, -.18, -.09, -.12, -.028],
  [11, -.02, .08, .11, .037],
  [18, .24, .13, .23, .045],
  [27, .38, -.07, .30, -.041],
  [32, .17, -.20, .39, -.059],
  [37.4, .04, -.025, .13, -.012],
  [41.4, -.16, .085, -.06, .055],
  [47, -.28, .08, -.19, .01],
  [52.5, -.06, 0, -.06, 0],
  [59.05, 0, 0, 0, 0],
];

function cameraAt(time) {
  const last = cameraRoute.length - 1;
  const rightIndex = cameraRoute.findIndex(key => key[0] > time);
  if (rightIndex < 1) return cameraRoute[rightIndex === -1 ? last : 0].slice(1);
  const a = cameraRoute[rightIndex - 1];
  const b = cameraRoute[rightIndex];
  const previous = cameraRoute[Math.max(0, rightIndex - 2)];
  const next = cameraRoute[Math.min(last, rightIndex + 1)];
  const span = b[0] - a[0];
  const u = (time - a[0]) / span;
  const u2 = u * u;
  const u3 = u2 * u;
  return a.slice(1).map((value, index) => {
    const column = index + 1;
    const tangentA = previous === a ? 0 : span * (b[column] - previous[column]) / (b[0] - previous[0]);
    const tangentB = next === b ? 0 : span * (next[column] - value) / (next[0] - a[0]);
    return (2 * u3 - 3 * u2 + 1) * value + (u3 - 2 * u2 + u) * tangentA
      + (-2 * u3 + 3 * u2) * b[column] + (u3 - u2) * tangentB;
  });
}

function project(x, y, depth, camera, width, height) {
  const [lateral, vertical, approach, bank] = camera;
  const unit = Math.min(width, height);
  const scale = 1 + approach * depth;
  const dx = (x - width / 2) * scale - lateral * unit * depth;
  const dy = (y - height / 2) * scale - vertical * unit * depth;
  const turn = bank * (.65 + depth * .35);
  return [width / 2 + dx * Math.cos(turn) - dy * Math.sin(turn),
    height / 2 + dy * Math.cos(turn) + dx * Math.sin(turn), scale];
}

function drawForeground(ctx, width, height, time, camera, fragments, rocks) {
  const visible = smooth(23.5, 27, time) * (1 - smooth(36, 39, time));
  if (visible < .001) return;
  const unit = Math.min(width, height);
  for (const [index, rock] of fragments.entries()) {
    const progress = ((time - 24) * rock.speed + rock.offset + 2) % 1;
    const distance = 1 - progress;
    const burst = progress * progress * progress;
    const [x, y] = project(
      width * (.49 + rock.x * (.15 + burst * 1.1)),
      height * (.55 + rock.y * (.12 + burst * .83)),
      .65 + burst * .89, camera, width, height,
    );
    const size = unit * rock.size * (.1 + burst);
    const alpha = visible * smooth(1, 0, distance) * (1 - smooth(.93, 1, progress));
    drawRock(ctx, rocks[index % rocks.length], x, y, size, rock.rotation + progress * 2.2, alpha);
  }
}

function loadImage(file, onload) {
  const image = new Image();
  image.onload = () => onload(image);
  image.src = new URL(`./assets/${file}`, import.meta.url).href;
  return image;
}

function cropImage(image, sx, sy, sw, sh) {
  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  canvas.getContext('2d').drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas;
}

function makeGlobeTexture(image, exposure, sideLight = -.63, interval = .09) {
  const size = 288;
  const output = document.createElement('canvas');
  output.width = output.height = size;
  const renderer = output.getContext('2d', { willReadFrequently: true });
  renderer.drawImage(image, 0, 0, size, size);
  const source = renderer.getImageData(0, 0, size, size).data;
  const frame = renderer.createImageData(size, size);
  const rim = (size - 1) / 2;
  const indices = new Uint32Array(size * size);
  const geometry = new Float32Array(size * size * 4);
  let count = 0;
  for (let i = 0; i < size * size; i++) {
    const x = (i % size - rim) / rim;
    const y = (Math.floor(i / size) - rim) / rim;
    if (x * x + y * y >= 1) continue;
    const z = Math.sqrt(1 - x * x - y * y);
    const light = Math.max(0, -.04 + x * sideLight - y * .30 + z * .65);
    const daylight = exposure * (.035 + light ** 1.26);
    const offset = count * 4;
    indices[count++] = i * 4;
    geometry.set([x, y, z, daylight], offset);
    frame.data[i * 4 + 3] = Math.min(255, z * 1600);
  }
  let previous = -Infinity;
  return (time, rotation, tilt) => {
    if (time - previous < interval && time >= previous) return output;
    previous = time;
    const c = Math.cos(rotation), s = Math.sin(rotation);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const data = frame.data;
    for (let pixel = 0; pixel < count; pixel++) {
      const i = indices[pixel];
      const offset = pixel * 4;
      const x = geometry[offset], y = geometry[offset + 1], z = geometry[offset + 2];
      const upright = y * ct + z * st;
      const front = z * ct - y * st;
      let u = x * c + front * s;
      let v = upright;
      const distanceSquared = u * u + v * v;
      // The source is one observed hemisphere. Keep the motion within that view.
      if (distanceSquared > .984064) {
        const edge = .992 / Math.sqrt(distanceSquared);
        u *= edge; v *= edge;
      }
      const j = (Math.round((v + 1) * rim) * size + Math.round((u + 1) * rim)) * 4;
      const daylight = geometry[offset + 3];
      data[i] = source[j] * daylight;
      data[i + 1] = source[j + 1] * daylight;
      data[i + 2] = source[j + 2] * daylight + (1 - daylight) * z * 3;
    }
    renderer.putImageData(frame, 0, 0);
    return output;
  };
}

function makeSaturnMaterial() {
  const texture = document.createElement('canvas');
  texture.width = texture.height = 384;
  const ctx = texture.getContext('2d');
  const frame = ctx.createImageData(384, 384);
  const noise = randomGenerator(32371);
  for (let row = 0; row < 384; row++) {
    const lat = Math.asin((row - 191.5) / 192);
    for (let column = 0; column < 384; column++) {
      const index = (row * 384 + column) * 4;
      const ripple = Math.sin(column * .079 + lat * 23) * .12;
      const bands = Math.sin(lat * 18 + ripple) * 8 + Math.sin(lat * 43) * 4 + Math.sin(lat * 95 + ripple * 6) * 2;
      const tone = 177 + bands - 15 * Math.abs(lat) + (noise() - .5) * 5;
      frame.data.set([tone + 26, tone + 14, tone - 4, 255], index);
    }
  }
  ctx.putImageData(frame, 0, 0);
  return makeGlobeTexture(texture, .51, -.63, .2);
}

function makeSaturnRings() {
  const layer = document.createElement('canvas');
  layer.width = 2048;
  layer.height = 728;
  const ctx = layer.getContext('2d');
  ctx.translate(1024, 364);
  for (let band = 0; band < 255; band++) {
    const fraction = band / 254;
    const gap = (fraction > .67 && fraction < .72) || (fraction > .88 && fraction < .895);
    if (gap) continue;
    const density = .28 + .23 * Math.sin(band * .43) ** 2 + .23 * Math.sin(band * .076) ** 2;
    const orbit = 421 * (1.24 + fraction * 1.14);
    const color = Math.round(112 + 24 * Math.sin(band * .12));
    ctx.lineWidth = 2.1 + 1.55 * Math.sin(band * .72) ** 2;
    const light = ctx.createLinearGradient(-orbit, -orbit * .24, orbit, orbit * .24);
    light.addColorStop(0, `rgba(${color + 22},${color + 18},${color + 14},${density * .81})`);
    light.addColorStop(.47, `rgba(${color},${color - 5},${color - 10},${density * .50})`);
    light.addColorStop(1, `rgba(24,25,29,${density * .62})`);
    ctx.strokeStyle = light;
    ctx.beginPath();
    ctx.ellipse(0, 0, orbit, orbit * .35, 0, 0, 2 * Math.PI);
    ctx.stroke();
  }
  return layer;
}

function drawSaturn(ctx, material, rings, x, y, radius, alpha, time, bank) {
  if (alpha < .005) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(.19 + bank);
  ctx.globalAlpha = alpha;
  const scale = radius / 421;
  ctx.drawImage(rings, -1024 * scale, -364 * scale, 2048 * scale, 728 * scale);
  const sphere = material(time, .09 + bank * .5, -.03);
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, 0, radius, radius * .92, 0, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(sphere, -radius, -radius * .92, radius * 2, radius * 1.84);
  const shadow = ctx.createLinearGradient(0, -radius * .18, 0, radius * .36);
  shadow.addColorStop(0, '#0c080400'); shadow.addColorStop(.73, '#0c080479'); shadow.addColorStop(1, '#0c080400');
  ctx.fillStyle = shadow; ctx.fillRect(-radius, -radius * .18, radius * 2, radius * .54);
  // The near half of the same ring texture covers the visible surface.
  ctx.drawImage(rings, 603, 364, 842, 364, -radius, 0, radius * 2, 364 * scale);
  ctx.restore();
  ctx.restore();
}

function makeEarthPoints(image, random) {
  const sampler = document.createElement('canvas');
  sampler.width = sampler.height = 112;
  const ctx = sampler.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, sampler.width, sampler.height);
  const pixels = ctx.getImageData(0, 0, sampler.width, sampler.height).data;
  const points = [];
  for (let y = 3; y < 109; y += 2) {
    for (let x = 3; x < 109; x += 2) {
      const nx = (x - 55.5) / 52;
      const ny = (y - 55.5) / 52;
      const radius = nx * nx + ny * ny;
      if (radius > .96 || random() > .62) continue;
      const offset = (y * sampler.width + x) * 4;
      const color = `rgb(${pixels[offset]},${pixels[offset + 1]},${pixels[offset + 2]})`;
      points.push({ x: nx, y: ny, color, driftX: (random() - .5) * 2.7, driftY: (random() - .5) * 2.2, phase: random() * 6.28, size: .55 + random() * .95 });
    }
  }
  return points;
}

function drawSpiralNebula(ctx, width, height, dust) {
  const maxR = Math.min(width, height) * .76;
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR);
  glow.addColorStop(0, 'rgba(115,127,143,.13)');
  glow.addColorStop(.24, 'rgba(54,69,92,.12)');
  glow.addColorStop(.62, 'rgba(24,34,52,.08)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-maxR, -maxR, maxR * 2, maxR * 2);
  ctx.save();
  ctx.rotate(-.34);
  ctx.globalCompositeOperation = 'screen';
  for (const speck of dust) {
    const angle = speck.arm * 2.86 + speck.t * (4.1 + speck.arm * .27);
    const radius = maxR * (.035 + speck.t * .95);
    const spread = maxR * (.022 + speck.t * .14);
    const x = Math.cos(angle) * radius + Math.cos(angle + Math.PI / 2) * spread * speck.offset;
    const y = Math.sin(angle) * radius * .47 + Math.sin(angle + Math.PI / 2) * spread * speck.offset * .52;
    const twinkle = .62 + .38 * Math.sin(speck.phase) ** 2;
    ctx.fillStyle = speck.warm
      ? `rgba(218,198,174,${speck.alpha * twinkle})`
      : `rgba(149,173,206,${speck.alpha * twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, speck.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStars(ctx, width, height, time, stars, blackHole) {
  const cx = width * .527;
  const cy = height * .51;
  const pull = blackHole;
  for (const star of stars) {
    let x = (star.x * width + time * star.vx + width * 2) % width;
    let y = (star.y * height + time * star.vy + height * 2) % height;
    if (pull > 0) {
      const dx = x - cx;
      const dy = y - cy;
      const distance = Math.max(18, Math.hypot(dx, dy));
      const bend = pull * (0.35 + Math.min(2.5, 240 / distance));
      const angle = Math.atan2(dy, dx) + bend * .91;
      const orbit = distance * (1 - pull * (.45 + .5 * star.pulse / 2.8));
      if (orbit < Math.min(width, height) * (.025 + pull * .17)) continue;
      x = cx + Math.cos(angle) * orbit;
      y = cy + Math.sin(angle) * orbit;
    }
    const twinkle = .45 + .55 * Math.pow(Math.sin(time * star.pulse + star.phase), 2);
    ctx.fillStyle = `rgba(${star.warm ? '255,220,174' : '215,228,244'},${star.alpha * twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, star.radius * (star.warm ? 1.45 : 1), 0, Math.PI * 2);
    ctx.fill();
    if (star.bright) {
      const flare = star.radius * (3.2 + twinkle * 2.2);
      const corona = ctx.createRadialGradient(x, y, .1, x, y, flare * 1.9);
      corona.addColorStop(0, `rgba(247,248,250,${star.alpha * twinkle * .7})`);
      corona.addColorStop(.16, `rgba(210,223,243,${star.alpha * twinkle * .23})`);
      corona.addColorStop(1, 'rgba(170,197,229,0)');
      ctx.fillStyle = corona;
      ctx.beginPath(); ctx.arc(x, y, flare * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(224,235,248,${star.alpha * twinkle * .6})`;
      ctx.lineWidth = .55;
      ctx.beginPath();
      ctx.moveTo(x - flare, y); ctx.lineTo(x + flare, y);
      ctx.moveTo(x, y - flare * .7); ctx.lineTo(x, y + flare * .7);
      ctx.stroke();
    }
  }
  if (pull < .6) {
    const x = width * .822;
    const y = height * .146;
    const pulse = Math.pow(Math.max(0, Math.cos(time * Math.PI * .9)), 15);
    const glow = ctx.createRadialGradient(x,y,0,x,y,27);
    glow.addColorStop(0, `rgba(236,245,255,${.74 + pulse * .24})`);
    glow.addColorStop(.07, `rgba(195,220,255,${.23 + pulse * .48})`);
    glow.addColorStop(1, 'rgba(139,192,244,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 27, y - 27, 54, 54);
    ctx.strokeStyle = `rgba(200,224,246,${.08 + pulse * .58})`;
    ctx.lineWidth = .65;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 6); ctx.lineTo(x + 24, y - 6); ctx.stroke();
  }
}

function drawPlanetSphere(ctx, image, x, y, radius, alpha, tint = 'blue', tide) {
  if (!image || alpha <= .001) return;
  const bite = tide ? smooth(BITE_CONTACT, BITE_CONTACT + .19, tide.time) : 0;
  const cutEdge = [];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  if (tide && tide.time > tidalScars[0].release) {
    for (let i = 0; i < 240; i++) {
      const angle = i / 240 * Math.PI * 2 - Math.PI;
      const distance = Math.atan2(Math.sin(angle - tide.angle), Math.cos(angle - tide.angle));
      let cut = 0;
      for (const scar of tidalScars) {
        const side = (distance - scar.offset) / scar.width;
        const shape = Math.max(0, 1 - Math.abs(side)) * (.61 + .39 * Math.cos(side * 10) ** 2);
        cut += scar.depth * shape * smooth(scar.release, scar.release + .53, tide.time);
      }
      if (bite > 0) {
        let gouge = 0;
        for (const scar of biteScars) {
          const side = Math.abs(Math.atan2(Math.sin(angle - scar.angle), Math.cos(angle - scar.angle))) / scar.width;
          gouge = Math.max(gouge, scar.depth * Math.sqrt(Math.max(0, 1 - side * side)));
        }
        const jagged = 1 + .105 * Math.sin(angle * 81) + .064 * Math.cos(angle * 147);
        cut = Math.max(cut, bite * gouge * jagged);
      }
      const edge = radius * (1 - cut);
      const px = x + Math.cos(angle) * edge;
      const py = y + Math.sin(angle) * edge;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      if (bite > 0 && angle > -.86 && angle < .93) cutEdge.push([px, py]);
    }
    ctx.closePath();
  } else {
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
  ctx.clip();
  ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
  if (cutEdge.length) {
    const heat = 1 - smooth(BITE_CONTACT + .16, 54.2, tide.time);
    // The hot, freshly exposed crust fades while the scar travels with Earth.
    ctx.beginPath();
    for (const [px, py] of cutEdge) ctx.lineTo(px, py);
    ctx.globalAlpha = alpha * bite * (.36 + .60 * heat);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#492f2b';
    ctx.lineWidth = Math.max(.9, radius * (.025 + heat * .065));
    ctx.stroke();
    ctx.strokeStyle = '#e1ad80';
    ctx.globalAlpha = alpha * bite * (.32 + .47 * heat);
    ctx.lineWidth = Math.max(.6, radius * .014);
    ctx.stroke();
  }
  ctx.restore();
  for (let i = 0; i < 7; i++) {
    const rgb = tint === 'amber' ? '207,176,146' : '135,187,235';
    ctx.strokeStyle = `rgba(${rgb},${alpha * (1 - i / 7) ** 2 * .22})`;
    ctx.lineWidth = 1.3;
    const offset = tint === 'amber' ? .75 : 0;
    const rimEnd = -.24 + offset - i * .055;
    ctx.beginPath(); ctx.arc(x, y, radius + i * .95, -3.43 + offset + i * .045,
      rimEnd + (-.86 - rimEnd) * bite); ctx.stroke();
  }
}

function drawPointEarth(ctx, points, cx, cy, radius, time, progress, alpha = 1) {
  const gather = smooth(1.2, 7.6, time);
  const scatter = Math.max(0, 1 - gather);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const pulse = .68 + .32 * Math.sin(time * 2.8 + p.phase);
    const seed = (i * .61803398875) % 1;
    const settle = smooth(seed * .46, seed * .46 + .42, progress);
    const x = cx + (p.x + p.driftX * (1 - settle) * scatter) * radius;
    const y = cy + (p.y + p.driftY * (1 - settle) * scatter) * radius;
    const pointAlpha = smooth(seed * .42, seed * .42 + .24, progress) * (.42 + gather * .58) * pulse;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha * pointAlpha;
    ctx.beginPath(); ctx.arc(x, y, p.size * (.65 + settle * .5), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function makeVapor(color, seed) {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 96;
  const ctx = stamp.getContext('2d');
  const random = randomGenerator(seed);
  for (let index = 0; index < 64; index++) {
    const angle = random() * Math.PI * 2;
    const offset = random() * 26;
    const x = 48 + Math.cos(angle) * offset;
    const y = 48 + Math.sin(angle) * offset * .76;
    const radius = 5 + random() * 16;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, `rgba(${color},${.065 + random() * .16})`);
    glow.addColorStop(.48, `rgba(${color},.038)`);
    glow.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return stamp;
}

function makeDustNoise() {
  const width = 512, height = 256;
  const field = new Float32Array(width * height);
  const random = randomGenerator(830427);
  for (const [columns, rows, weight] of [[8,8,.43], [16,16,.27], [32,32,.16], [64,64,.09], [128,128,.05]]) {
    const lattice = Float32Array.from({ length: columns * rows }, random);
    for (let y = 0; y < height; y++) {
      const v = y * rows / height;
      const row = Math.floor(v);
      const fy = smooth(0, 1, v - row);
      const top = row * columns;
      const bottom = ((row + 1) % rows) * columns;
      for (let x = 0; x < width; x++) {
        const u = x * columns / width;
        const left = Math.floor(u), right = (left + 1) % columns;
        const fx = smooth(0, 1, u - left);
        const a = lattice[top + left] * (1 - fx) + lattice[top + right] * fx;
        const b = lattice[bottom + left] * (1 - fx) + lattice[bottom + right] * fx;
        field[y * width + x] += (a * (1 - fy) + b * fy) * weight;
      }
    }
  }
  return (x, y) => {
    const column = Math.floor(x);
    const mix = x - column;
    const row = (Math.floor(y) & 255) * width;
    return field[row + (column & 511)] * (1 - mix) + field[row + ((column + 1) & 511)] * mix;
  };
}

function makeTidalCurtain() {
  const canvas = document.createElement('canvas');
  const columns = canvas.width = 256;
  const rows = canvas.height = 104;
  const ctx = canvas.getContext('2d');
  const frame = ctx.createImageData(columns, rows);
  const noise = makeDustNoise();
  const cross = Float32Array.from({ length: rows }, (_, y) => (y - (rows - 1) * .5) / (rows * .43));
  const shearSin = cross.map(v => Math.sin(v * 3));
  const shearCos = cross.map(v => Math.cos(v * 3));
  const billowSin = cross.map(v => Math.sin(v * 4));
  const billowCos = cross.map(v => Math.cos(v * 4));
  let previous = -Infinity;
  return (time, join, release) => {
    if (time - previous < .028 && time >= previous) return canvas;
    previous = time;
    const data = frame.data;
    const reach = .14 + join * .49;
    for (let x = 0; x < columns; x++) {
      const u = x / (columns - 1) * 1.20 - .10;
      const mid = .52 + .036 * Math.sin(time * .67 + u * 3);
      const dustMix = smooth(mid - .16, mid + .16, u);
      const spanMask = Math.max((1 - smooth(reach - .13, reach, u)) * smooth(-.1,.025,u),
        smooth(1 - reach, 1 - reach + .13, u) * (1 - smooth(.975,1.1,u)));
      const opening = smooth(.02,.12,Math.abs(u - (.33 - release * .06)));
      const visibility = spanMask * (1 - release * (1 - opening));
      const shoulder = Math.min(1, Math.abs(u - mid) * 1.94) ** 1.27;
      const silhouette = .70 + .30 * shoulder;
      const left = x * .86 - time * 17;
      const right = x * .84 + time * 13 + 137;
      const roll = Math.sin(u * 11 - time * .92) * .075 + Math.sin(u * 22 + time * .69) * .037;
      const bend = .08 * Math.sin(u * Math.PI) - roll;
      const shearAngle = u * 5 - time * .62 - bend * 3;
      const billowAngle = u * 8 - bend * 4;
      const shearX = 15 * Math.sin(shearAngle), shearY = 15 * Math.cos(shearAngle);
      const billowX = 9 * Math.sin(billowAngle), billowY = 9 * Math.cos(billowAngle);
      for (let y = 0; y < rows; y++) {
        const i = (y * columns + x) * 4;
        const v = cross[y] - bend;
        const side = Math.abs(v);
        if (visibility < .001 || side > silhouette + .27) {
          data[i + 3] = 0;
          continue;
        }
        const shear = v * 65 + shearX * shearCos[y] + shearY * shearSin[y];
        const broadY = y * .99 + roll * 70 + billowX * billowCos[y] + billowY * billowSin[y];
        const low = noise(left + shear, broadY);
        const warm = noise(right - shear, broadY + 83);
        const bulk = low + (warm - low) * dustMix;
        const billow = noise(x * 1.68 - time * 10 + bulk * 59, y * 1.82 + bulk * 42);
        const edge = silhouette + (bulk - .5) * .55 + (billow - .5) * .24;
        const cover = clamp((edge - side) * 2.43);
        const density = cover * cover * (3 - 2 * cover);
        const relief = clamp((bulk * .70 + billow * .30 - .28) * 2.05 - Math.max(0,v) * .13);
        const light = relief * relief * (1.35 - .35 * relief);
        data[i] = 14 + light * (177 + dustMix * 18);
        data[i + 1] = 20 + light * (185 - dustMix * 12);
        data[i + 2] = 28 + light * (191 - dustMix * 45);
        data[i + 3] = 255 * visibility * density * (.35 + .62 * clamp((bulk - .22) * 1.96 + billow * .32));
      }
    }
    ctx.putImageData(frame, 0, 0);
    return canvas;
  };
}

function drawTidalExchange(ctx, time, curtain, amount, earth, jupiter) {
  if (amount <= .003) return;
  const dx = jupiter.x - earth.x, dy = jupiter.y - earth.y;
  const distance = Math.hypot(dx, dy);
  const nearEarth = earth.radius * .68;
  const nearJupiter = jupiter.radius * .91;
  const span = Math.max(20, distance - nearEarth - nearJupiter);
  const join = smooth(20.2, 27.4, time);
  const volume = smooth(20.5, 31, time);
  const release = smooth(37.7, 42.55, time);
  const thickness = earth.radius * (.37 + volume * .72) + span * (.018 + volume * .145);
  const vapor = curtain(time, join, release);
  ctx.save();
  ctx.translate(earth.x, earth.y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.globalAlpha = amount * (1 - release * .36);
  ctx.drawImage(vapor, nearEarth - span * .1 + span * release * .17,
    -thickness * .69, span * 1.20, thickness * 1.38);
  ctx.restore();
}

function makeRockSprites() {
  const random = randomGenerator(248806);
  return Array.from({ length: 16 }, (_, index) => {
    const rock = document.createElement('canvas');
    rock.width = rock.height = 64;
    const ctx = rock.getContext('2d');
    ctx.translate(32, 32);
    const vertices = Array.from({ length: 17 }, (_, edge) => {
      const angle = (edge + (random() - .5) * .6) / 17 * Math.PI * 2;
      const rim = 18 + random() * 9;
      return [rim * Math.cos(angle) * (.85 + index % 4 * .07), rim * Math.sin(angle) * (.69 + index % 5 * .06)];
    });
    ctx.beginPath();
    for (const [x, y] of vertices) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.clip();
    const colors = index % 3 === 0 ? ['#aaa49a', '#66625b', '#24262a'] : ['#a2b6bd', '#52626b', '#181e25'];
    const stone = ctx.createLinearGradient(-20, -24, 18, 24);
    colors.forEach((color, stop) => stone.addColorStop(stop * .5, color));
    ctx.fillStyle = stone;
    ctx.fillRect(-32, -32, 64, 64);
    const interior = [-6 + random() * 12, -8 + random() * 16];
    for (let facet = 0; facet < vertices.length; facet++) {
      ctx.fillStyle = facet < 9 ? `rgba(4,7,10,${random() * .53})` : `rgba(226,222,209,${random() * .45})`;
      ctx.beginPath();
      ctx.moveTo(...interior);
      ctx.lineTo(...vertices[facet]);
      ctx.lineTo(...vertices[(facet + 1) % vertices.length]);
      ctx.fill();
    }
    for (let crater = 0; crater < 12; crater++) {
      const x = (random() - .5) * 41, y = (random() - .5) * 39, radius = 1 + random() * 4;
      ctx.fillStyle = '#21272d6e';
      ctx.beginPath(); ctx.ellipse(x, y, radius, radius * .73, -.35, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#c7c5b34d';
      ctx.lineWidth = .8;
      ctx.beginPath(); ctx.ellipse(x, y, radius, radius * .73, -.35, .3, 2.45); ctx.stroke();
    }
    return rock;
  });
}

function drawRock(ctx, rock, x, y, size, spin, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.globalAlpha = alpha;
  const tumble = .61 + .39 * Math.abs(Math.cos(spin * 1.76));
  ctx.drawImage(rock, -size, -size * tumble, size * 2, size * 2 * tumble);
  ctx.restore();
}

function drawTidalFragments(ctx, time, earth, jupiter, rocks) {
  const theta = Math.atan2(jupiter.y - earth.y, jupiter.x - earth.x);
  const span = Math.max(24, Math.hypot(jupiter.x - earth.x, jupiter.y - earth.y) - earth.radius - jupiter.radius);
  for (const [index, scar] of tidalScars.entries()) {
    const elapsed = time - scar.release;
    if (elapsed < 0 || elapsed > 7.4) continue;
    const heading = theta + scar.offset;
    const startX = earth.x + Math.cos(heading) * earth.radius * .99;
    const startY = earth.y + Math.sin(heading) * earth.radius * .99;
    for (let chip = 0; chip < 9; chip++) {
      const travel = clamp((elapsed - chip * .105) / (4.9 + chip % 4 * .54)) ** 1.19;
      const drift = Math.sin(travel * Math.PI) * (chip - 4) * 8.5;
      const distance = span * travel * 1.15;
      const x = startX + Math.cos(theta) * distance - Math.sin(theta) * drift;
      const y = startY + Math.sin(theta) * distance + Math.cos(theta) * drift;
      const size = earth.radius * (.025 + .045 / (1 + chip * .58)) * (1 - travel * .34);
      const alpha = smooth(chip * .105, .22 + chip * .105, elapsed) * (1 - smooth(.78, .99, travel));
      if (alpha > .005) drawRock(ctx, rocks[(index * 7 + chip) % rocks.length], x, y, size, (.8 + chip % 3 * .27) * elapsed + chip * 1.7 + index, alpha);
    }
  }
}

function drawDistantSun(ctx, width, height, time, fragments) {
  const unit = Math.min(width, height);
  const originX = width * .765;
  const originY = height * .205;
  const fracture = smooth(53.55, 54.95, time);
  const pull = smooth(54.15, 58.85, time);
  const [x,y,scale] = fallIntoVortex(originX,originY,width,height,pull * .84);
  const radius = Math.max(2.8, unit * .0068);
  const halo = ctx.createRadialGradient(x,y,0,x,y,radius * (5.1 + fracture * 2));
  halo.addColorStop(0, `rgba(255,211,152,${.55 * (1 - fracture * .85)})`);
  halo.addColorStop(.33,`rgba(240,158,86,${.18 * (1 - pull)})`);
  halo.addColorStop(1,'#e8a45e00');
  ctx.fillStyle = halo;
  ctx.fillRect(x-radius*8,y-radius*8,radius*16,radius*16);
  if (fracture < .999) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1 + fracture * 1.54, 1 - fracture * .51);
    ctx.globalAlpha = 1 - fracture;
    ctx.fillStyle = '#fff0ce';
    ctx.beginPath(); ctx.arc(0,0,radius*scale,0,Math.PI*2); ctx.fill();
    if (fracture > 0) {
      ctx.strokeStyle = '#412320'; ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.moveTo(-radius,-radius*.23); ctx.lineTo(-radius*.28,radius*.21);
      ctx.lineTo(radius*.09,-radius*.46); ctx.lineTo(radius,radius*.19); ctx.stroke();
    }
    ctx.restore();
  }
  if (fracture <= 0) return;
  for (const [index, chip] of fragments.entries()) {
    const jet = fracture * (7 + chip.distance * 34);
    const [fx,fy] = fallIntoVortex(originX + Math.cos(chip.angle)*jet,
      originY + Math.sin(chip.angle)*jet,width,height,Math.min(1,pull*(.75 + chip.distance*.27)));
    if (Math.hypot(fx-width*.527,fy-height*.51) <= vortexRadius(unit,time)) continue;
    const facet = (1.1 + chip.width*2.1) * (1 - pull*.57);
    ctx.globalAlpha = fracture * (1 - smooth(.79,1,pull));
    ctx.fillStyle = index % 3 ? '#e9a765' : '#ffe6af';
    ctx.beginPath(); ctx.moveTo(fx-facet,fy); ctx.lineTo(fx+facet*.74,fy-facet*.53);
    ctx.lineTo(fx+facet,fy+facet); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function fallIntoVortex(x, y, width, height, amount) {
  const centerX = width * .527;
  const centerY = height * .51;
  const dx = x - centerX;
  const dy = y - centerY;
  const angle = amount * 1.12;
  const scale = 1 - amount * .92;
  return [centerX + (dx * Math.cos(angle) - dy * Math.sin(angle)) * scale,
    centerY + (dy * Math.cos(angle) + dx * Math.sin(angle)) * scale, scale];
}

function drawEngine(ctx, x, y, angle, size, intensity, time, seed, visibility) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const flicker = 1 + .075 * Math.sin(time * 24 + seed) + .055 * Math.sin(time * 39 + seed);
  const length = size * (12 + 19 * intensity) * flicker;
  if (intensity > .002) {
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = visibility * intensity;
    for (let layer = 0; layer < 3; layer++) {
      const reach = length * [1, .70, .28][layer];
      const width = size * [1.74, .73, .29][layer];
      const heat = ctx.createLinearGradient(0, 0, reach, 0);
      heat.addColorStop(0, ['#e6ab7850', '#ffdda3ce', '#fbffff'][layer]);
      heat.addColorStop(.22, ['#bb97a342', '#acdcffd7', '#c4e6ffee'][layer]);
      heat.addColorStop(.59, ['#798ead28', '#8fafd755', '#8cbbff54'][layer]);
      heat.addColorStop(1, '#91acff00');
      ctx.fillStyle = heat;
      ctx.beginPath();
      for (const side of [1, -1]) {
        for (let i = 0; i <= 25; i++) {
          const u = (side > 0 ? i : 25 - i) / 25;
          const curl = Math.sin(u * 9 - time * 7 + seed) * u * size * .28 - u * u * size * .86;
          const eddy = 1 + .18 * Math.sin(u * 29 - time * 18 + seed + side);
          const spread = (layer === 0 ? .21 + 1.2 * u : 1 - .64 * u) * width * eddy;
          if (i === 0 && side > 0) ctx.moveTo(u * reach, curl + side * spread);
          else ctx.lineTo(u * reach, curl + side * spread);
        }
      }
      ctx.closePath();
      ctx.fill();
    }
    for (let n = 0; n < 15; n++) {
      const u = (time * (.75 + n % 3 * .22) + n * .271 + seed) % 1;
      const spread = Math.sin(n * 2.47 + seed) * (u + .08) * size * 2.5;
      ctx.strokeStyle = `rgba(212,230,255,${(1 - u) * .48})`;
      ctx.lineWidth = .45 + (1 - u) * .65;
      ctx.beginPath();
      ctx.moveTo(u * length, spread);
      ctx.lineTo(u * length + size * (.25 + u), spread + .22);
      ctx.stroke();
    }
    for (let knot = 0; knot < 5; knot++) {
      const along = (.39 + knot * .73) * size;
      const spread = size * (.39 - knot * .045);
      const pulse = .49 + .51 * Math.sin(time * 22 - knot * 1.82 + seed) ** 2;
      ctx.fillStyle = `rgba(210,239,255,${pulse * intensity * (.38 - knot * .045)})`;
      ctx.beginPath();
      ctx.moveTo(along - size * .26, 0);
      ctx.lineTo(along, -spread);
      ctx.lineTo(along + size * .42, 0);
      ctx.lineTo(along, spread);
      ctx.fill();
    }
  }
  ctx.restore();
}

const engineBanks = [
  { across: -.58, depth: .91, size: .051, delay: .25, auxiliary: .18 },
  { across: -.04, depth: .95, size: .068, delay: 0, auxiliary: 0 },
  { across: .54, depth: .90, size: .050, delay: .46, auxiliary: -.17 },
];
const outerEngines = [
  { across: -.82, depth: .82, size: .024, delay: .74 },
  { across: .81, depth: .81, size: .022, delay: .91 },
];

function makeEngineMount() {
  const canvas = document.createElement('canvas');
  canvas.width = 112;
  canvas.height = 88;
  const ctx = canvas.getContext('2d');
  ctx.translate(65, 44);
  const ground = ctx.createRadialGradient(-7, 1, 6, -7, 1, 43);
  ground.addColorStop(0, '#131719d8'); ground.addColorStop(.36, '#2028306e'); ground.addColorStop(1, '#1a202600');
  ctx.fillStyle = ground;
  ctx.fillRect(-65, -44, 112, 88);
  const shell = ctx.createLinearGradient(-37, -22, 16, 25);
  shell.addColorStop(0, '#101821');
  shell.addColorStop(.34, '#455560');
  shell.addColorStop(.56, '#26313a');
  shell.addColorStop(1, '#151b21');
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.moveTo(-41, -14); ctx.lineTo(-27, -25); ctx.lineTo(-6, -19);
  ctx.lineTo(13, -12); ctx.lineTo(13, 12); ctx.lineTo(-6, 19);
  ctx.lineTo(-27, 25); ctx.lineTo(-41, 14); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8195a359';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-40, -12); ctx.lineTo(-27, -23); ctx.lineTo(-8, -17);
  ctx.moveTo(-40, 12); ctx.lineTo(-27, 23); ctx.lineTo(-8, 17);
  for (const y of [-14, -7, 0, 7, 14]) {
    ctx.moveTo(-38, y * .79); ctx.lineTo(-18, y); ctx.lineTo(-8, y * .85);
  }
  ctx.stroke();
  const collar = ctx.createLinearGradient(0, -20, 0, 20);
  collar.addColorStop(0, '#8097a8'); collar.addColorStop(.38, '#394d60'); collar.addColorStop(1, '#141c25');
  ctx.fillStyle = collar;
  ctx.beginPath(); ctx.ellipse(3, 0, 13, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#080d14';
  ctx.beginPath(); ctx.ellipse(5, 0, 9, 15.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#617c90';
  ctx.beginPath(); ctx.ellipse(6, 0, 7, 12, 0, -.9, 1.46); ctx.stroke();
  return canvas;
}

function makeAuxiliaryFlame() {
  const canvas = document.createElement('canvas');
  canvas.width = 144;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  for (const [length, spread, neutral, middle] of [
    [144, 13, '#d8efff99', '#769dc663'],
    [89, 7, '#f6fffff0', '#8bbbe2a8'],
    [27, 3, '#fff9df', '#b5e4fef7'],
  ]) {
    const heat = ctx.createLinearGradient(0, 0, length, 0);
    heat.addColorStop(0, neutral); heat.addColorStop(.32, middle); heat.addColorStop(1, '#abcfff00');
    ctx.fillStyle = heat;
    ctx.beginPath();
    ctx.moveTo(0, 16 - spread * .39);
    ctx.bezierCurveTo(length * .27, 16 - spread, length * .69, 16 - spread * .72, length, 12);
    ctx.bezierCurveTo(length * .73, 17 + spread, length * .27, 16 + spread, 0, 16 + spread * .39);
    ctx.fill();
  }
  return canvas;
}

function makeEngineLight() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const light = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  light.addColorStop(0, '#c6e5ffa8');
  light.addColorStop(.32, '#7db6f154');
  light.addColorStop(1, '#93c7ff00');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
}

function drawEngineBank(ctx, cx, cy, radius, exhaustAngle, time, amount, visible, art, thrustX, thrustY) {
  if (visible <= .001) return;
  const ex = Math.cos(exhaustAngle);
  const ey = Math.sin(exhaustAngle);
  const { wake, light, mount, auxiliary } = art;
  const nozzles = [];
  function drawAuxiliary(x, y, size, delay, seed) {
    const pulse = .85 + .15 * Math.sin(time * 13 + seed);
    const intensity = amount * smooth(37.35 + delay, 38.24 + delay, time) * pulse;
    nozzles.push({ x, y, size, intensity, lead: false });
    if (intensity <= .01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(exhaustAngle);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = visible * intensity * .72;
    const spread = size * (1.55 + .3 * Math.sin(time * 11 + seed));
    ctx.drawImage(auxiliary, 0, -spread, size * (7 + 16 * intensity), spread * 2);
    ctx.restore();
  }
  for (const [index, site] of engineBanks.entries()) {
    const rim = Math.sqrt(1 - site.across ** 2);
    const x = cx + radius * (ex * rim * site.depth - ey * site.across);
    const y = cy + radius * (ey * rim * site.depth + ex * site.across);
    const arrival = smooth(37.35 + site.delay, 38.22 + site.delay, time);
    const intensity = amount * (.88 + .12 * Math.sin(time * 9 + index * 2.31) ** 2) * arrival;
    const size = radius * site.size;
    nozzles.push({ x, y, size, intensity, lead: true });
    if (intensity > .01 && time > 38.4) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let trail = 0; trail < 4; trail++) {
        const age = (time * .51 + trail / 4 + index * .17) % 1;
        const along = size * (9 + age * 33);
        const across = Math.sin(age*9+index) * age * size*2.4;
        const spread = size * (1.65 + age * 4.7);
        ctx.globalAlpha = intensity * visible * age * (1 - age) * .71;
        const lag = smooth(37.35,46,time) - smooth(37.35,46,time - age*1.7);
        const xTrail = x + ex * along - ey * across - thrustX * lag;
        const yTrail = y + ey * along + ex * across - thrustY * lag;
        ctx.drawImage(wake,xTrail-spread,yTrail-spread,spread*2,spread*2);
      }
      ctx.restore();
    }
    drawEngine(ctx, x, y, exhaustAngle, size, intensity, time, index * 3.91, visible);
    if (site.auxiliary) {
      const across = site.auxiliary;
      const setback = .16 + across * site.across * .48;
      const sx = x - radius * (ex * setback + ey * across);
      const sy = y + radius * (-ey * setback + ex * across);
      const delay = site.delay + .28;
      const seed = index * 3.2;
      const scale = size * (.41 + .09 * Math.sin(seed));
      drawAuxiliary(sx, sy, scale, delay, seed);
    }
  }
  for (const [index, site] of outerEngines.entries()) {
    const rim = Math.sqrt(1 - site.across ** 2);
    const x = cx + radius * (ex * rim * site.depth - ey * site.across);
    const y = cy + radius * (ey * rim * site.depth + ex * site.across);
    drawAuxiliary(x, y, radius * site.size, site.delay, 9 + index * 2.4);
  }
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, radius * 1.004, 0, Math.PI * 2); ctx.clip();
  for (const { x, y, size, intensity, lead } of nozzles) {
    if (intensity <= .01) continue;
    const reach = size * (lead ? 4.3 : 3.4);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = visible * intensity * (lead ? .61 : .40);
    ctx.drawImage(light, x - reach, y - reach, reach * 2, reach * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const { x, y, size, intensity, lead } of nozzles) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(exhaustAngle);
    ctx.globalAlpha = visible * (lead ? 1 : .82);
    ctx.drawImage(mount, -size * 2.95, -size * 2, size * 5.09, size * 4);
    if (intensity > .01) {
      ctx.globalAlpha = visible * intensity;
      ctx.drawImage(light, -size * .71, -size, size * 1.8, size * 2);
      ctx.fillStyle = '#e7f7ff';
      ctx.beginPath(); ctx.ellipse(size * .24, 0, size * .26, size * .49, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawRelayRoute(ctx, width, height, time, earthX, earthY) {
  const opacity = smooth(RING_APPROACH, RELAY_OCCLUSION - .25, time) * (1 - smooth(44.55, 45.05, time));
  if (opacity < .001) return;
  const x = width * .79, y = height * .64;
  const distance = Math.hypot(x - earthX, y - earthY);
  const startX = earthX + (x - earthX) * Math.min(.84, height * .17 / distance);
  const startY = earthY + (y - earthY) * Math.min(.84, height * .17 / distance);
  const sweep = (time - RING_APPROACH) * 1.34 % 1;
  const failed = time >= RELAY_LOSS;
  const retry = time >= RELAY_RETRY;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = failed ? '#dc826e' : retry ? '#e6b691' : '#c9dce4';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(startX + (x - startX) * (failed ? .44 : .84), startY + (y - startY) * (failed ? .44 : .84));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-5, -5, 10, 10);
  ctx.globalAlpha *= 1 - sweep;
  ctx.strokeRect(-5 - sweep * 17, -5 - sweep * 17, 10 + sweep * 34, 10 + sweep * 34);
  ctx.restore();
}

function drawBiteDebris(ctx, width, height, time, debris) {
  if (time < BITE_TIME || time >= VOID_TIME) return;
  const unit = Math.min(width, height);
  const cx = width * .527;
  const cy = height * .51;
  const pull = smooth(VORTEX_TIME, 58.8, time);
  const exit = 1 - Math.exp(-(time - BITE_TIME) * 1.22);
  ctx.save();
  for (const [index, shard] of debris.entries()) {
    if (index > 192) break;
    const distance = unit * (.018 + exit * (.10 + shard.distance * .62)) * (1 - pull ** 1.19);
    const radius = time > VORTEX_TIME ? vortexRadius(unit,time) : 0;
    if (distance < radius * 1.02) continue;
    const angle = shard.angle + pull * (1.25 + (1 - shard.distance) * 2.7);
    const x = cx + Math.cos(angle) * distance;
    const y = cy + Math.sin(angle) * distance * (.45 + shard.flat);
    const chip = shard.width * (index % 7 === 0 ? 5.6 : 2.25) * (.56 + exit * .85);
    ctx.globalAlpha = shard.alpha * (.78 + .22 * Math.sin(time * 4.5 + shard.angle)) * (1 - pull * .67);
    ctx.fillStyle = index % 4 === 0 ? '#cbdae6' : '#12181d';
    ctx.strokeStyle = index % 4 === 0 ? '#9ab2c6' : '#666e75';
    ctx.lineWidth = .65;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * chip, y + Math.sin(angle) * chip);
    ctx.lineTo(x - Math.sin(angle) * chip * .78, y + Math.cos(angle) * chip * .78);
    ctx.lineTo(x - Math.cos(angle) * chip * .54, y - Math.sin(angle) * chip * .54);
    ctx.lineTo(x + Math.sin(angle) * chip * .33, y - Math.cos(angle) * chip * .33);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawEarthEjecta(ctx, width, height, time, x, y, radius, rocks) {
  if (time < BITE_CONTACT || time >= VOID_TIME) return;
  const elapsed = time - BITE_CONTACT;
  const pull = smooth(VORTEX_TIME + .48, 58.73, time);
  const horizon = time >= VORTEX_TIME ? vortexRadius(Math.min(width, height), time) : 0;
  for (let index = 0; index < 32; index++) {
    const scar = biteScars[index % biteScars.length];
    const spread = Math.sin(index * 2.399);
    const heading = scar.angle + spread * scar.width * .65;
    const burst = 1 - Math.exp(-Math.max(0, elapsed - index % 7 * .023) * 1.8);
    const travel = radius * (.32 + .74 * (index * .618 % 1)) * burst;
    const edge = radius * (1 - scar.depth * (.3 + .61 * (index * .379 % 1)));
    const [fx, fy, shrink] = fallIntoVortex(x + Math.cos(heading) * edge + travel * Math.cos(heading * 1.85),
      y + Math.sin(heading) * edge + travel * Math.sin(heading * 1.85 + spread * .46), width, height, pull);
    if (Math.hypot(fx - width * .527, fy - height * .51) < horizon) continue;
    const size = radius * (.014 + .065 * (index * .673 % 1) ** 1.7) * shrink;
    const alpha = smooth(0, .29, elapsed) * (1 - smooth(.67, .98, pull));
    drawRock(ctx, rocks[index % rocks.length], fx, fy, size, index * 2.1 + elapsed * (.6 + spread * .7), alpha);
  }
}

function drawBlackHole(ctx, width, height, time, strength, debris) {
  if (strength <= .002) return;
  const unit = Math.min(width, height);
  const cx = width * .527;
  const cy = height * .51;
  const radius = vortexRadius(unit,time);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-.16 + time * .008);
  ctx.globalCompositeOperation = 'screen';
  for (let layer = 0; layer < 8; layer++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * (1.33 + layer * .083), radius * (.43 + layer * .028), -.035, -.32 + layer * .34, Math.PI * 1.35 + layer * .22);
    ctx.strokeStyle = layer % 2 ? `rgba(195,215,230,${strength * .07})` : `rgba(234,207,173,${strength * .084})`;
    ctx.lineWidth = Math.max(1, radius * (.023 - layer * .002));
    ctx.stroke();
  }
  for (const shard of debris) {
    const age = (shard.offset + (time - VORTEX_TIME) * shard.speed) % 1;
    const distance = radius * (1.04 + (1 - age) ** 2 * 3 * shard.distance);
    const angle = shard.angle + age * (2.8 + shard.distance * 3.5);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance * shard.flat;
    const alpha = strength * Math.sin(Math.PI * age) * shard.alpha;
    ctx.strokeStyle = shard.warm ? `rgba(255,209,162,${alpha})` : `rgba(177,205,230,${alpha})`;
    ctx.lineWidth = shard.width;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x + Math.sin(angle) * shard.width * (4 + strength * 12), y - Math.cos(angle) * shard.width * (3 + strength * 7));
    ctx.stroke();
  }
  const halo = ctx.createRadialGradient(0, 0, radius * .84, 0, 0, radius * 2.6);
  halo.addColorStop(0, `rgba(0,0,0,${strength})`);
  halo.addColorStop(.43, `rgba(0,0,0,${strength * .82})`);
  halo.addColorStop(.62, `rgba(0,0,0,${strength * .32})`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, radius * 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(204,221,238,${strength * .27})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.arc(0,0,radius * 1.012,Math.PI * .91,Math.PI * 1.96); ctx.stroke();
  ctx.restore();
}

function createVortexWarp() {
  const side = 192;
  const lens = document.createElement('canvas');
  lens.width = lens.height = side;
  const input = lens.getContext('2d', { willReadFrequently: true });
  const warped = document.createElement('canvas');
  warped.width = warped.height = side;
  const output = warped.getContext('2d');
  const frame = output.createImageData(side,side);
  const geometry = [];
  for (let y=0;y<side;y++) {
    for (let x=0;x<side;x++) {
      const dx = (x + .5) / side * 2 - 1;
      const dy = (y + .5) / side * 2 - 1;
      const r = Math.hypot(dx,dy);
      if (r >= 1) continue;
      const index = (y * side + x) * 4;
      const angle = Math.atan2(dy, dx);
      const weight = 1 - smooth(.23, .99, r);
      geometry.push(index, r, angle, weight, weight * (1.66 + .24 * Math.sin(angle * 2)));
      frame.data[index + 3] = (1 - smooth(.81, 1, r)) * 255;
    }
  }
  const coordinates = Float32Array.from(geometry);
  const data = frame.data;
  let nextSample = -Infinity;
  let lastTime = -Infinity;
  let previousRatio = 0;
  return (ctx, source, left, top, size, ratio, strength, time) => {
    // The optical distortion changes slowly. Reuse it between samples while
    // the silhouette, horizon and foreground debris continue every frame.
    if (time + .001 >= nextSample || time < lastTime || ratio !== previousRatio) {
      nextSample = Math.max(time, nextSample) + 1 / 30;
      previousRatio = ratio;
      input.drawImage(source, left * ratio, top * ratio, size * ratio, size * ratio, 0, 0, side, side);
      const samples = input.getImageData(0, 0, side, side).data;
      for (let pixel = 0; pixel < coordinates.length; pixel += 5) {
        const index = coordinates[pixel];
        const distance = coordinates[pixel + 1] * (1 + .37 * coordinates[pixel + 3] * strength);
        const twist = coordinates[pixel + 2] - coordinates[pixel + 4] * strength;
        const sampleX = clamp((1 + Math.cos(twist) * distance) * .5 * side, 0, side - 1.01);
        const sampleY = clamp((1 + Math.sin(twist) * distance) * .5 * side, 0, side - 1.01);
        const ix = Math.floor(sampleX);
        const iy = Math.floor(sampleY);
        const i = (iy * side + ix) * 4;
        const dx = sampleX - ix;
        const dy = sampleY - iy;
        for (let component = 0; component < 3; component++) {
          const j = i + component;
          const upper = samples[j] + dx * (samples[j + 4] - samples[j]);
          const rowBelow = j + side * 4;
          const lower = samples[rowBelow] + dx * (samples[rowBelow + 4] - samples[rowBelow]);
          data[index + component] = upper + dy * (lower - upper);
        }
      }
      output.putImageData(frame, 0, 0);
    }
    lastTime = time;
    ctx.drawImage(warped, left, top, size, size);
  };
}

function drawWhiteField(ctx, width, height, time, stars) {
  ctx.fillStyle = '#fbfbfa';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = .17;
  drawStars(ctx, width, height, time, stars.slice(0, 125), 0);
  ctx.restore();
  const unit = Math.min(width, height);
  ctx.save();
  ctx.translate(width * .5, height * .49);
  ctx.rotate(-.18);
  for (let layer = 0; layer < 4; layer++) {
    const reveal = smooth(59 + layer * .55, 61 + layer * .6, time);
    ctx.globalAlpha = reveal * (.22 - layer * .035);
    ctx.strokeStyle = '#68747b';
    ctx.lineWidth = layer === 0 ? 1.2 : .7;
    ctx.beginPath();
    ctx.ellipse(0, 0, unit * (.19 + layer * .115), unit * (.12 + layer * .075), 0, -.38, Math.PI * 1.42);
    ctx.stroke();
  }
  ctx.restore();
}

export function createCinematicField(canvas, root) {
  const context = canvas.getContext('2d', { alpha: false });
  let earthMaterial;
  let earthPoints = [];
  let jupiterMaterial;
  const saturnMaterial = makeSaturnMaterial();
  const saturnRings = makeSaturnRings();
  const tidalCurtain = makeTidalCurtain();
  const engineArt = {
    light: makeEngineLight(),
    wake: makeVapor('84,126,151', 90178),
    mount: makeEngineMount(),
    auxiliary: makeAuxiliaryFlame(),
  };
  const rocks = makeRockSprites();
  const random = randomGenerator(240024);
  const stars = Array.from({ length: 620 }, () => ({
    x: random(), y: random(), radius: .34 + random() * 1.25,
    alpha: .32 + random() * .68, vx: (random() - .5) * .004, vy: (random() - .5) * .002,
    pulse: .3 + random() * 2.5, phase: random() * Math.PI * 2,
    bright: random() > .978, warm: random() > .92,
  }));
  const galaxyDust = Array.from({ length: 1260 }, () => ({
    arm: Math.floor(random() * 2), t: Math.pow(random(), .78), offset: (random() + random() + random() - 1.5),
    size: .22 + random() * 1.35, alpha: .09 + random() * .38,
    phase: random() * Math.PI * 2, warm: random() > .77,
  }));
  const liveStars = stars.filter((star, index) => star.bright || index % 5 === 0);
  const distantStars = stars.filter(star => !liveStars.includes(star));
  const asteroids = Array.from({ length: 74 }, () => ({ angle: random() * 6.28, distance: .32 + random() * .48, speed: .002 + random() * .01, size: .5 + random() * 2.7, phase: random() * 6.28, bright: random() > .68 }));
  const foreground = Array.from({ length: 21 }, () => ({
    x: random() * 2 - 1, y: random() * 1.6 - .6,
    offset: random(), size: .009 + random() * .042, speed: .10 + random() * .22,
    rotation: random() * 6.28,
  }));
  const debris = Array.from({ length: 470 }, () => ({
    angle: random() * 6.28, offset: random(), speed: .12 + random() * .27,
    distance: .12 + random() * .88, flat: .35 + random() * .28, alpha: .15 + random() * .55,
    width: .35 + random() * 1.1, warm: random() > .56,
  }));
  loadImage('earth-blue-marble.jpg', image => {
    const edge = Math.round(image.naturalWidth * .086);
    const span = image.naturalWidth - edge * 2;
    const surface = cropImage(image, edge, edge, span, span);
    earthPoints = makeEarthPoints(surface, random);
    earthMaterial = makeGlobeTexture(surface, .58);
  });
  loadImage('jupiter-cassini.jpg', image => { jupiterMaterial = makeGlobeTexture(cropImage(image, 111, 89, 284, 280), .56, .66); });
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let nextWidth = Math.max(1, canvas.clientWidth);
  let nextHeight = Math.max(1, canvas.clientHeight);
  const resize = new ResizeObserver(entries => {
    if (!canvas.isConnected) {
      resize.disconnect();
      return;
    }
    const { width, height } = entries[0].contentRect;
    nextWidth = Math.max(1, Math.round(width));
    nextHeight = Math.max(1, Math.round(height));
  });
  resize.observe(canvas);
  const backdrop = document.createElement('canvas');
  const spiral = document.createElement('canvas');
  const sky = backdrop.getContext('2d');
  const arms = spiral.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const drawVortexWarp = createVortexWarp();
  const sunFragments = debris.slice(0,18);
  return function draw(time, ambientOnly = false) {
    const nextRatio = Math.min(window.devicePixelRatio || 1, 1.35, Math.sqrt(900000 / (nextWidth * nextHeight)));
    if (nextWidth !== width || nextHeight !== height || nextRatio !== pixelRatio) {
      width = nextWidth; height = nextHeight; pixelRatio = nextRatio;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      backdrop.width = Math.ceil(width * 1.32);
      backdrop.height = Math.ceil(height * 1.32);
      spiral.width = spiral.height = Math.ceil(Math.min(width, height) * 1.60);
      arms.translate(spiral.width * .5, spiral.height * .5);
      drawSpiralNebula(arms, width, height, galaxyDust);
      drawStars(sky, backdrop.width, backdrop.height, 0, distantStars, 0);
    }
    const phase = root.dataset.phase || '';
    if (phase === 'safe' || phase === 'safe-form') { drawWhiteField(context, width, height, time, stars); return; }
    context.fillStyle = '#010205';
    context.fillRect(0, 0, width, height);
    if (!ambientOnly && (phase === 'purged' || phase === 'collapse')) return;
    const camera = ambientOnly ? cameraAt(0) : cameraAt(time);
    context.save();
    context.translate(-camera[0] * width * .033, -camera[1] * height * .06);
    const blackStrength = ambientOnly ? 0 : smooth(VORTEX_TIME, 58.3, time);
    const motion = reducedMotion.matches ? 0 : Math.min(time, VORTEX_TIME);
    context.globalAlpha = 1 - smooth(0, .22, blackStrength);
    context.save();
    context.translate(width * .50 + Math.sin(motion * .038) * width * .038, height * .50 - motion * height * .00045);
    context.rotate(Math.sin(motion * .041) * .12);
    context.drawImage(backdrop, -backdrop.width * .5, -backdrop.height * .5);
    context.restore();
    context.save();
    context.translate(width * (.43 + Math.sin(motion * .038) * .044), height * (.37 - motion * .0012));
    context.rotate(motion * .019);
    context.drawImage(spiral, -spiral.width * .5, -spiral.height * .5);
    context.restore();
    context.globalAlpha = 1;
    drawStars(context, width, height, time, liveStars, blackStrength);
    if (blackStrength > 0) {
      context.globalAlpha = smooth(0, .22, blackStrength);
      drawStars(context, width, height, time, distantStars, blackStrength);
      context.globalAlpha = 1;
    }
    context.restore();
    drawDistantSun(context, width, height, ambientOnly ? 0 : time, sunFragments);
    if (ambientOnly) return;
    const unit = Math.min(width, height);
    const portrait = height > width * 1.14;
    const jupiterEdge = portrait ? .12 : -.09;
    const jupiterHeight = portrait ? .32 : .38;

    // One restrained, fading orbital arc gives the journey scale without UI glyphs.
    context.save();
    context.globalAlpha = .15 * (1 - smooth(43, 52, time));
    context.translate(width * .5, height * .5);
    context.rotate(-.24);
    context.strokeStyle = 'rgba(190,210,231,.28)'; context.lineWidth = .7;
    context.beginPath(); context.ellipse(0, 0, unit * .42, unit * .19, 0, -.66, 1.4); context.stroke();
    context.restore();

    // Jupiter arrives before the engine ignition and draws fine particulate
    // streams away from the smaller, point-built Earth.
    const jupiterIn = smooth(9.4, 25.6, time);
    const jupiterOut = 1 - smooth(42.4, 47.2, time);
    const exchangeGap = smooth(16, 24.9, time) * (1 - smooth(36.9, 44, time));
    const [jupiterX, jupiterY, jupiterScale] = project(
      width * (-.47 + (jupiterEdge + .47) * jupiterIn - .032 * exchangeGap) - width * .30 * smooth(38.7, 46.1, time),
      height * (jupiterHeight + .025 * Math.sin(time * .13)), .18, camera, width, height,
    );
    const jupiterR = unit * (.39 + .17 * jupiterIn) * (1 - smooth(39.5, 47, time) * .27) * jupiterScale;
    const earthTravel = smooth(37.35, 46, time);
    const earthDistanceX = width * (portrait ? .19 : .10);
    const earthDistanceY = -height * (portrait ? .047 : .07);
    const [earthWorldX, earthWorldY, earthScale] = project(
      width * (.495 + (portrait ? .105 : .017) * exchangeGap) + earthTravel * earthDistanceX,
      height * .50 + earthTravel * earthDistanceY, .38, camera, width, height,
    );
    const biteApproach = smooth(49.25, BITE_CONTACT, time);
    const biteX = earthWorldX - width * .028 * biteApproach;
    const biteY = earthWorldY + (height * .5 - earthWorldY) * biteApproach * .92;
    const earthFall = smooth(54.05, 58.75, time);
    const [earthX, earthY, earthShrink] = fallIntoVortex(biteX,biteY,width,height,earthFall);
    const earthRadius = unit * ((portrait ? .205 : .166) - earthTravel * .018) * earthScale;
    const earthR = earthRadius * earthShrink;
    const tidalAngle = Math.atan2(jupiterY - earthY, jupiterX - earthX);
    const earth = { x: earthX, y: earthY, radius: earthR };
    const jupiter = { x: jupiterX, y: jupiterY, radius: jupiterR };

    // The local view of Earth is in front of Saturn. The remote relay is on
    // the other side of the rings, where the route briefly disappears.
    drawRelayRoute(context, width, height, time, earthX, earthY);
    const saturnIn = smooth(36.4, 40.2, time);
    const saturnOut = 1 - smooth(58.08, VOID_TIME, time);
    if (saturnIn * saturnOut > .001) {
      const approach = smooth(36.4, 44.5, time);
      const ringFlyby = approach * (1 - .50 * smooth(44.5, 47.9, time));
      const [worldX, worldY, scale] = project(width * ((portrait ? 1.02 : 1.10) + .59 * (1 - approach)), height * ((portrait ? 1.03 : 1.16) - .27 * ringFlyby),
        .82, camera, width, height);
      const saturnFall = smooth(53.35, VOID_TIME, time);
      const [sx, sy] = fallIntoVortex(worldX,worldY,width,height,saturnFall);
      const shrink = 1 - .62 * smooth(53.55, VOID_TIME, time);
      drawSaturn(context, saturnMaterial, saturnRings, sx, sy, unit * (.49 + .33 * ringFlyby) * scale * shrink,
        saturnIn * saturnOut, time, camera[3] + saturnFall * .86 - .06 * ringFlyby);
    }

    if (time < 10.8) drawPointEarth(context, earthPoints, earthX, earthY, earthR, time, smooth(1.3, 8, time), 1 - smooth(6.7, 10.8, time));
    if (earthMaterial) {
      const reveal = smooth(5.8, 10, time) * (1 - smooth(57.78, 58.75, time));
      const turn = .22 * smooth(8, 26, time) - .37 * smooth(32, 48, time) + earthFall * .36;
      if (reveal > .001) drawPlanetSphere(context, earthMaterial(time, turn, camera[3]), earthX, earthY, earthR, reveal,
        'blue', { time, angle: tidalAngle });
    }
    if (jupiterMaterial && jupiterIn * jupiterOut > .001) {
      const turn = -.15 + .45 * smooth(10, 44, time);
      drawPlanetSphere(context, jupiterMaterial(time, turn, -.03 - camera[3]), jupiterX, jupiterY, jupiterR, jupiterIn * jupiterOut, 'amber');
    }
    const suction = smooth(19, 28.7, time) * (1 - smooth(38.8, 43.0, time));
    drawTidalExchange(context, time, tidalCurtain, suction, earth, jupiter);
    drawTidalFragments(context, time, earth, jupiter, rocks);

    // Small rocks cross the field in front of the planets before the transfer
    // rail fractures, with individual impacts clustered around completion.
    const belt = smooth(24, 29, time) * (1 - smooth(37, 41, time));
    if (belt > .001) {
      context.save(); context.globalCompositeOperation = 'screen';
      for (const rock of asteroids) {
        const angle = rock.angle + time * rock.speed;
        const [x, y] = project(width * .48 + Math.cos(angle) * unit * rock.distance,
          height * .5 + Math.sin(angle) * unit * rock.distance * .58, .38 + rock.size * .14, camera, width, height);
        const streak = 1.8 + rock.size * (rock.bright ? 4.7 : 1.4);
        context.fillStyle = `rgba(${rock.bright ? '224,231,238' : '121,142,161'},${belt * (.25 + .5 * Math.abs(Math.sin(time * 4 + rock.phase)))})`;
        context.beginPath(); context.ellipse(x, y, rock.size, rock.size * .68, angle, 0, Math.PI * 2); context.fill();
        if (rock.bright) { context.strokeStyle = `rgba(220,230,237,${belt * .24})`; context.lineWidth = .7; context.beginPath(); context.moveTo(x, y); context.lineTo(x - Math.cos(angle) * streak * 4, y - Math.sin(angle) * streak); context.stroke(); }
      }
      context.restore();
    }

    const ignition = smooth(37.25, 39.3, time) * (1 - smooth(45.5, 50.5, time));
    const exhaustAngle = Math.atan2(-earthDistanceY, -earthDistanceX) + camera[3] * (.65 + .38 * .35);
    drawEngineBank(context, earthX, earthY, earthR, exhaustAngle, time, ignition,
      smooth(36.8, 37.34, time) * (1 - smooth(46.8, 50.5, time)), engineArt, earthDistanceX, earthDistanceY);
    drawForeground(context, width, height, time, camera, foreground, rocks);
    if (blackStrength > .075) {
      const extent = Math.min(unit * .459, vortexRadius(unit,time) * 3.3);
      drawVortexWarp(context, canvas, width * .527 - extent, height * .51 - extent, extent * 2, pixelRatio, blackStrength, time);
    }
    drawBiteDebris(context, width, height, time, debris);
    drawEarthEjecta(context, width, height, time, biteX, biteY, earthRadius, rocks);
    drawBlackHole(context, width, height, time, blackStrength, debris);
    if (time > 57.4) {
      const voidness = smooth(57.4, VOID_TIME, time);
      context.fillStyle = `rgba(1,2,5,${voidness})`;
      context.fillRect(0, 0, width, height);
    }
  };
}
