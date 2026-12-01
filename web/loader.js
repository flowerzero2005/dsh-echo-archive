import { createCinematicField, BITE_TIME, VORTEX_TIME, RING_APPROACH, RELAY_OCCLUSION, RELAY_RETRY, RELAY_LOSS } from './cinematic-field.js';
import { createLaunchRenderer } from './launch.js';

const INTRO_SECONDS = 86.4;
const AUTH_SECONDS = INTRO_SECONDS;
const ASSEMBLY_SECONDS = 7.9;
const STAMP_START = 71.25;
const REPAIR_HOLD_TIME = 77.15;
// Story time remains real time: long compositing passes and white-space details
// are allowed to complete at their authored speed instead of being squeezed.
const storyMap = [[0, 0], [INTRO_SECONDS, INTRO_SECONDS]];
function storyClock(seconds) {
    for (let index = 1; index < storyMap.length; index++) {
        const [nextReal, nextStory] = storyMap[index];
        if (seconds > nextReal)
            continue;
        const [previousReal, previousStory] = storyMap[index - 1];
        return previousStory + (nextStory - previousStory) * (seconds - previousReal) / (nextReal - previousReal);
    }
    return INTRO_SECONDS;
}
const phaseTimeline = [
    { at: 0, phase: 'blackout', panel: 'startup' },
    { at: 0.55, phase: 'startup-data', panel: 'startup' },
    { at: 3.2, phase: 'site-update', panel: 'startup' },
    { at: 5.6, phase: 'welcome-back', panel: 'startup' },
    { at: 7.2, phase: 'scan-lock', panel: 'startup' },
    { at: 8.8, phase: 'seal-nodes', panel: 'startup' },
    { at: ASSEMBLY_SECONDS + 1.6, phase: 'seal-assemble', panel: 'startup' },
    { at: 11.2, phase: 'seal-arrows', panel: 'startup' },
    { at: 12.4, phase: 'seal-turn', panel: 'startup' },
    { at: 14.5, phase: 'seal-release', panel: 'startup' },
    { at: 17, phase: 'lockup', panel: 'boot' },
    { at: 18.1, phase: 'designation', panel: 'identity' },
    { at: 25, phase: 'number-hold', panel: 'identity' },
    { at: 27.6, phase: 'fragments', panel: 'containment' },
    { at: 28.2, phase: 'containment', panel: 'containment' },
    { at: 34, phase: 'seal-final', panel: 'containment' },
    { at: RELAY_LOSS, phase: 'stall', panel: 'containment' },
    { at: 44.1, phase: 'fracture', panel: 'containment' },
    { at: 44.6, phase: 'breach', panel: 'breach' },
    { at: 48.8, phase: 'correction', panel: 'breach' },
    { at: 59.05, phase: 'purged', panel: 'correction' },
    { at: 60.9, phase: 'collapse', panel: 'correction' },
    { at: 65.5, phase: 'safe', panel: 'correction' },
    { at: 81.2, phase: 'safe-form', panel: 'correction' },
    { at: 81.6, phase: 'white-pause', panel: 'correction' },
    { at: 82.7, phase: 'return', panel: 'correction' },
    { at: 84.65, phase: 'return-handoff', panel: 'authorization' },
    { at: AUTH_SECONDS, phase: 'authorization', panel: 'authorization' },
];
const audioCues = [
    { at: 0.55, type: 'power-on' },
    { at: 3.2, type: 'update' },
    { at: 7.2, type: 'scan' },
    { at: ASSEMBLY_SECONDS + 1.6, type: 'assemble' },
    { at: 12.4, type: 'orbit' },
    { at: 14.5, type: 'release' },
    { at: 18.1, type: 'reels' },
    { at: 25, type: 'reels-stop' },
    { at: 28.2, type: 'containment' },
    { at: 30.85, type: 'rock-impact' },
    { at: 36.8, type: 'transfer-complete' },
    { at: 37.35, type: 'ignition' },
    { at: RING_APPROACH, type: 'ring-passage' },
    { at: RELAY_OCCLUSION, type: 'relay-shadow' },
    { at: RELAY_RETRY, type: 'relay-retry' },
    { at: RELAY_LOSS, type: 'stall' },
    { at: 44.1, type: 'fracture' },
    { at: 44.6, type: 'breach' },
    { at: 48.8, type: 'danger-class' },
    { at: 49.2, type: 'maw-intro' },
    { at: BITE_TIME, type: 'correction' },
    { at: 59.3, type: 'clock-start' },
    { at: 60.9, type: 'collapse' },
    { at: 65.5, type: 'safe' },
    { at: 66.5, type: 'stellar-gather' },
    { at: 69.85, type: 'clock-lock' },
    { at: 70.7, type: 'water-ripple' },
    { at: STAMP_START + .77, type: 'stamp' },
    { at: 82.7, type: 'return' },
    { at: AUTH_SECONDS, type: 'auth' },
];
const svgNamespace = 'http://www.w3.org/2000/svg';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const LEVEL_LABEL = { listener: '观测员', navigator: '领航员', weaver: '构筑员' };
function makeRandom(seed) {
    let value = seed >>> 0;
    return () => {
        value = (value * 1664525 + 1013904223) >>> 0;
        return value / 4294967296;
    };
}
function createSealShards(root) {
    const svg = root.querySelector('.public-site-loader__seal');
    const defs = svg?.querySelector('defs');
    const shardLayer = svg?.querySelector('.public-site-loader__shards');
    const nodeLayer = svg?.querySelector('.public-site-loader__seal-nodes');
    if (!svg || !defs || !shardLayer || !nodeLayer)
        return [];
    const random = makeRandom(190719);
    const shards = [];
    const arrows = svg.querySelector('.public-site-loader__seal-arrows');
    const voidLayer = document.createElementNS(svgNamespace, 'g');
    voidLayer.classList.add('public-site-loader__seal-voids');
    svg.insertBefore(voidLayer, arrows);
    const centerX = 140;
    const centerY = 133;
    const radius = 340;
    const boundaries = [-150, -30, 90, 210];
    for (let index = 0; index < 3; index++) {
        const start = boundaries[index] * Math.PI / 180;
        const end = boundaries[index + 1] * Math.PI / 180;
        const shard = document.createElementNS(svgNamespace, 'g');
        shard.classList.add('seal-shard', `seal-shard--lobe-${index}`);
        const clip = document.createElementNS(svgNamespace, 'clipPath');
        const clipId = `seal-shard-clip-${index}`;
        clip.id = clipId;
        clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
        const cut = document.createElementNS(svgNamespace, 'path');
        const point = (angle, distance) => `${(centerX + Math.cos(angle) * distance).toFixed(2)} ${(centerY + Math.sin(angle) * distance).toFixed(2)}`;
        cut.setAttribute('d', `M ${point(start, 94)} L ${point(start, radius)} L ${point((start + end) / 2, radius + 34)} L ${point(end, radius)} L ${point(end, 94)} A 94 94 0 0 0 ${point(start, 94)} Z`);
        clip.append(cut);
        defs.append(clip);
        const art = document.createElementNS(svgNamespace, 'use');
        art.setAttribute('href', '#relay-mark-art');
        art.setAttribute('clip-path', `url(#${clipId})`);
        shard.append(art);
        shardLayer.append(shard);
        const angle = (boundaries[index] + 60) * Math.PI / 180;
        const drift = 112 + random() * 22;
        shards.push({
            element: shard,
            x: Math.cos(angle) * drift,
            y: Math.sin(angle) * drift,
            rotation: (index - 1) * 24 + (random() - 0.5) * 12,
            delay: index * 0.18,
        });
        shard.style.setProperty('--shard-delay', `${index * 180}ms`);
        shard.style.setProperty('--entry-x', `${Math.cos(angle) * (210 + random() * 80)}px`);
        shard.style.setProperty('--entry-y', `${Math.sin(angle) * (190 + random() * 75)}px`);
        shard.style.setProperty('--entry-rotate', `${(random() - 0.5) * 72}deg`);
    }
    if (arrows) {
        for (let index = 0; index < 3; index++) {
            const start = boundaries[index] * Math.PI / 180;
            const end = boundaries[index + 1] * Math.PI / 180;
            const angle = boundaries[index] + 60;
            const arcPoint = (radians) => `${(140 + Math.cos(radians) * 96).toFixed(2)} ${(133 + Math.sin(radians) * 96).toFixed(2)}`;
            const clip = document.createElementNS(svgNamespace, 'clipPath');
            clip.id = `seal-arrow-clip-${index}`;
            const region = document.createElementNS(svgNamespace, 'path');
            region.setAttribute('d', `M 140 133 L ${arcPoint(start)} A 96 96 0 0 1 ${arcPoint(end)} Z`);
            clip.append(region);
            defs.append(clip);
            const voidShard = document.createElementNS(svgNamespace, 'g');
            voidShard.classList.add('seal-void-shard');
            voidShard.style.setProperty('--arrow-delay', `${index * 170}ms`);
            voidShard.setAttribute('clip-path', `url(#seal-arrow-clip-${index})`);
            const voidArt = document.createElementNS(svgNamespace, 'use');
            voidArt.classList.add('seal-void-art');
            voidArt.setAttribute('href', '#relay-mark-art');
            voidShard.append(voidArt);
            const center = angle * Math.PI / 180;
            for (let line = 0; line < 2; line++) {
                const glitch = document.createElementNS(svgNamespace, 'rect');
                glitch.classList.add('seal-void-glitch');
                glitch.setAttribute('x', `${140 + Math.cos(center) * (51 + line * 13) - 13}`);
                glitch.setAttribute('y', `${133 + Math.sin(center) * (51 + line * 13) + (line ? 5 : -5)}`);
                glitch.setAttribute('width', line ? '18' : '26');
                glitch.setAttribute('height', line ? '1.6' : '2.2');
                voidShard.append(glitch);
            }
            voidLayer.append(voidShard);
            const arrow = document.createElementNS(svgNamespace, 'g');
            arrow.classList.add('seal-arrow-shard', `seal-arrow-shard--${index}`);
            arrow.style.setProperty('--arrow-delay', `${index * 170}ms`);
            arrow.style.setProperty('--arrow-x', `${Math.cos(angle * Math.PI / 180) * 120}vw`);
            arrow.style.setProperty('--arrow-y', `${Math.sin(angle * Math.PI / 180) * 110}vh`);
            const art = document.createElementNS(svgNamespace, 'use');
            art.setAttribute('href', '#relay-mark-art');
            art.setAttribute('clip-path', `url(#seal-arrow-clip-${index})`);
            arrow.append(art);
            arrows.append(arrow);
        }
    }
    const nodePoints = [];
    for (const angle of [-90, 30, 150]) {
        for (let index = 0; index < 10; index++) {
            const radiusOnSpoke = 24 + index * 11.2;
            const radians = (angle + (random() - 0.5) * 3) * Math.PI / 180;
            nodePoints.push([
                centerX + Math.cos(radians) * radiusOnSpoke,
                centerY + Math.sin(radians) * radiusOnSpoke,
            ]);
        }
    }
    for (let index = 0; index < 21; index++) {
        const angle = random() * Math.PI * 2;
        const radiusOnRing = 78 + random() * 30;
        nodePoints.push([centerX + Math.cos(angle) * radiusOnRing, centerY + Math.sin(angle) * radiusOnRing]);
    }
    nodePoints.forEach(([x, y], index) => {
        const node = document.createElementNS(svgNamespace, 'circle');
        node.classList.add('seal-node');
        node.setAttribute('cx', x.toFixed(2));
        node.setAttribute('cy', y.toFixed(2));
        node.setAttribute('r', (index % 4 === 0 ? 1.65 : 1.05).toString());
        node.style.setProperty('--node-delay', `${index * 24}ms`);
        nodeLayer.append(node);
    });
    return shards;
}
function applyEchoData(root) {
    const data = window.__ECHO;
    if (!data)
        return;
    const base = String(data.cwd || '').split(/[\\/]/).filter(Boolean).pop() || '本机';
    const percentLabel = `${Math.round((data.pressure || 0) * 100)}%`;
    const hudTop = root.querySelector('.public-site-loader__hud-top span');
    if (hudTop)
        hudTop.textContent = `DSH 本机节点 / ${base}`;
    const hudBottomSpans = [...root.querySelectorAll('.public-site-loader__hud-bottom span')];
    if (hudBottomSpans[0])
        hudBottomSpans[0].textContent = `模型路由 / ${data.model || '待校验'}`;
    if (hudBottomSpans[1] && data.surfaceTokens) {
        const cache = data.cacheReadTokens ? ` · 缓存 ${(data.cacheReadTokens / 1e6).toFixed(1)}M` : '';
        hudBottomSpans[1].textContent = `上下文 ${(data.surfaceTokens / 1000).toFixed(1)}k tokens${cache}`;
    }
    const kicker = root.querySelector('.public-site-loader__opening-kicker');
    if (kicker && data.model)
        kicker.textContent = `DSH 智能中枢 // ${data.model} · 本机会话节点`;
    const metaSpans = [...root.querySelectorAll('.public-site-loader__containment-meta > span')];
    if (metaSpans[0])
        metaSpans[0].innerHTML = `上下文占用 <i>${percentLabel}</i>`;
    if (metaSpans[1] && data.days)
        metaSpans[1].innerHTML = `会话窗口 <i>${data.days} 天</i>`;
    const bootStatuses = [...root.querySelectorAll('.public-site-loader__typed-status')];
    const finals = [`已索引 ${data.sessions ?? 0} 条`, data.model ? `已就绪 / ${data.model}` : '已就绪', data.steps ? `${data.steps} 步待续` : '待确认'];
    bootStatuses.forEach((node, index) => {
        if (finals[index])
            node.dataset.finalStatus = finals[index];
    });
    const recordNoteDetail = root.querySelector('.public-site-loader__record-note span');
    if (recordNoteDetail && data.title)
        recordNoteDetail.textContent = `最近记录「${data.title}」· 中继网同步中`;
}
function createDigitReels(digits) {
    const sessionId = String(window.__ECHO?.id || '').replace(/[^0-9a-z]/gi, '');
    const echoId = (sessionId.slice(0, 4) || '????').toUpperCase();
    return digits.map((digit, index) => {
        const reel = digit.querySelector('.public-site-loader__digit-reel');
        if (!reel)
            return undefined;
        const cycles = (index + 1) * 4;
        const cells = [];
        for (let cycle = 0; cycle < cycles; cycle++) {
            for (let number = 0; number < 10; number++) {
                cells.push(String(number));
            }
        }
        cells.push(echoId[index] ?? '?');
        reel.textContent = cells.join('\n');
        return reel;
    });
}
function createPrefixReels(root) {
    const prefix = root.querySelector('.public-site-loader__designation-prefix');
    if (!prefix)
        return [];
    const random = makeRandom(19071905);
    const symbols = ['E', 'C', 'H', 'O', '0', '1', '7', '9', '-', '/'];
    const reels = Array.from('DSH-').map((letter, index) => {
        const slot = document.createElement('span');
        slot.className = `public-site-loader__prefix-slot${letter === '-' ? ' public-site-loader__prefix-slot--dash' : ''}`;
        slot.setAttribute('aria-hidden', 'true');
        const reel = document.createElement('span');
        reel.className = 'public-site-loader__prefix-reel';
        const targetRow = 16 + index * 3;
        const cells = Array.from({ length: targetRow }, () => symbols[Math.floor(random() * symbols.length)]);
        cells.push(letter);
        reel.textContent = cells.join('\n');
        slot.append(reel);
        return { slot, reel, targetRow };
    });
    prefix.replaceChildren(...reels.map(({ slot }) => slot));
    return reels;
}
function seedGlassShards(root) {
    const svg = root.querySelector('.public-site-loader__glass-shards');
    const cracks = root.querySelector('.public-site-loader__cracks');
    if (!svg || !cracks)
        return;
    const random = makeRandom(470621);
    const impactX = 527;
    const impactY = 306;
    const points = [
        [26, 0],
        [314, 0],
        [691, 0],
        [974, 0],
        [1000, 213],
        [1000, 558],
        [834, 600],
        [482, 600],
        [110, 600],
        [0, 473],
        [0, 162],
    ];
    svg.replaceChildren();
    cracks.replaceChildren();
    points.forEach(([edgeX, edgeY], index) => {
        const [nextX, nextY] = points[(index + 1) % points.length];
        const nearX = impactX + (edgeX - impactX) * (0.35 + random() * 0.12);
        const nearY = impactY + (edgeY - impactY) * (0.35 + random() * 0.12);
        const midX = impactX + (edgeX - impactX) * (0.67 + random() * 0.08);
        const midY = impactY + (edgeY - impactY) * (0.67 + random() * 0.08);
        const path = document.createElementNS(svgNamespace, 'path');
        path.setAttribute('d', `M ${impactX} ${impactY} L ${nearX.toFixed(1)} ${(nearY + (random() - 0.5) * 28).toFixed(1)} L ${(midX + (random() - 0.5) * 24).toFixed(1)} ${midY.toFixed(1)} L ${edgeX} ${edgeY}`);
        path.style.setProperty('--crack-delay', `${index * 46}ms`);
        cracks.append(path);
        const shard = document.createElementNS(svgNamespace, 'polygon');
        shard.setAttribute('points', `${impactX},${impactY} ${nearX.toFixed(1)},${nearY.toFixed(1)} ${edgeX},${edgeY} ${nextX},${nextY}`);
        const angle = Math.atan2((edgeY + nextY) / 2 - impactY, (edgeX + nextX) / 2 - impactX);
        const distance = 20 + random() * 42;
        shard.style.setProperty('--drift-x', `${Math.cos(angle) * distance}vw`);
        shard.style.setProperty('--drift-y', `${Math.sin(angle) * distance}vh`);
        shard.style.setProperty('--drift-turn', `${(random() - 0.5) * 45}deg`);
        shard.style.setProperty('--drift-delay', `${Math.round(random() * 110)}ms`);
        svg.append(shard);
    });
}
function seedMawGlitches(root) {
    const layers = root.querySelectorAll('.public-site-loader__maw-glitch-blocks');
    const anchors = [117, 183, 256, 315, 384, 499, 579, 644, 708, 780, 875];
    layers.forEach((layer, side) => {
        const random = makeRandom(500024 + side * 137);
        anchors.forEach((anchor, index) => {
            const cluster = document.createElementNS(svgNamespace, 'g');
            cluster.classList.add('maw-glitch-cluster');
            cluster.style.setProperty('--cluster-delay', `${-((index * 173 + side * 281) % 1100)}ms`);
            for (const color of ['black', 'red', 'blue', 'purple']) {
                const shape = document.createElementNS(svgNamespace, 'path');
                shape.classList.add('maw-block', `maw-block--${color}`);
                const blocks = [];
                for (let block = 0; block < 4; block++) {
                    const x = Math.round(anchor + (random() - 0.5) * 43);
                    const y = Math.round(159 + (index % 3) * 17 + (random() - 0.5) * 50);
                    const width = Math.round((block % 3 ? 5 : 22) + random() * 28);
                    const height = Math.round((block % 3 ? 6 : 2) + random() * 9);
                    blocks.push(`M${x} ${y}h${width}v${height}h-${width}Z`);
                }
                shape.setAttribute('d', blocks.join(''));
                cluster.append(shape);
            }
            layer.append(cluster);
        });
    });
}
function seedOpeningStatic(root) {
    const layer = root.querySelector('.public-site-loader__opening-static');
    if (!layer)
        return;
    const random = makeRandom(19071924);
    const drifts = Array.from({ length: 8 }, () => {
        const drift = document.createElement('span');
        drift.className = 'public-site-loader__static-drift';
        drift.style.setProperty('--drift-x', `${Math.round((random() - 0.5) * 60)}px`);
        drift.style.setProperty('--drift-y', `${Math.round((random() - 0.5) * 44)}px`);
        drift.style.animationDuration = `${12 + random() * 6}s`;
        drift.style.animationDelay = `${-random() * 12}s`;
        layer.append(drift);
        return drift;
    });
    const symbols = ['⌁', '⟁', '⧖', '⟊', '∴', '⊗', '⌗', '⫷', '⫸', '⏣', '⦿', '⧉', '░', '▒', '▓', '0', '1', '7', '9', '∅', '↯', '⟟'];
    for (let index = 0; index < 96; index++) {
        const mark = document.createElement('i');
        mark.textContent = symbols[Math.floor(random() * symbols.length)];
        mark.style.left = `${random() * 100}%`;
        mark.style.top = `${random() * 100}%`;
        mark.style.opacity = `${0.18 + random() * 0.6}`;
        mark.style.rotate = `${Math.round((random() - 0.5) * 70)}deg`;
        drifts[index % drifts.length].append(mark);
    }
}
function fragmentDesignation(root, digits) {
    const layer = root.querySelector('.public-site-loader__transition-shards');
    const progress = root.querySelector('.public-site-loader__progress');
    if (!layer || !progress)
        return;
    layer.replaceChildren();
    layer.dataset.active = 'true';
    const progressBounds = progress.getBoundingClientRect();
    const shapes = [
        'polygon(0 0, 58% 0, 51% 42%, 0 48%)',
        'polygon(58% 0, 100% 0, 100% 43%, 51% 42%)',
        'polygon(0 48%, 51% 42%, 47% 100%, 0 100%)',
        'polygon(51% 42%, 100% 43%, 100% 100%, 47% 100%)',
        'polygon(20% 16%, 77% 13%, 84% 67%, 33% 76%)',
        'polygon(5% 32%, 46% 20%, 58% 73%, 8% 84%)',
    ];
    const shardsPerDigit = shapes.length;
    const shardTotal = digits.length * shardsPerDigit;
    let sequence = 0;
    digits.forEach((digit, digitIndex) => {
        const bounds = digit.getBoundingClientRect();
        shapes.forEach((shape, shapeIndex) => {
            const shard = document.createElement('span');
            shard.className = 'public-site-loader__number-shard';
            shard.textContent = '?';
            shard.style.left = `${bounds.left}px`;
            shard.style.top = `${bounds.top}px`;
            shard.style.width = `${bounds.width}px`;
            shard.style.height = `${bounds.height}px`;
            shard.style.clipPath = shape;
            const targetX = progressBounds.left + progressBounds.width * ((sequence + 0.5) / shardTotal);
            const targetY = progressBounds.top + progressBounds.height / 2;
            const dx = targetX - (bounds.left + bounds.width / 2);
            const dy = targetY - (bounds.top + bounds.height / 2);
            const twist = ((digitIndex + shapeIndex) % 2 ? 1 : -1) * (12 + shapeIndex * 3);
            shard.animate([
                { opacity: 1, transform: 'translate(0, 0) scale(1) rotate(0deg)' },
                { opacity: 0.92, transform: `translate(${dx * 0.45}px, ${dy * 0.32}px) scale(0.7) rotate(${twist}deg)`, offset: 0.44 },
                { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(0.08) rotate(${twist * 1.6}deg)` },
            ], {
                duration: 1380,
                delay: (sequence % 4) * 22,
                easing: 'cubic-bezier(0.18, 0.72, 0.18, 1)',
                fill: 'forwards',
            });
            layer.append(shard);
            sequence++;
        });
    });
    window.setTimeout(() => {
        layer.replaceChildren();
        delete layer.dataset.active;
    }, 1640);
}
function shatterThreatToSafe(root, leadMs) {
    const layer = root.querySelector('.public-site-loader__transition-shards');
    const breach = root.querySelector('.public-site-loader__breach');
    const safeWord = root.querySelector('.public-site-loader__safe-word');
    if (!layer || !breach || !safeWord)
        return;
    const bounds = breach.getBoundingClientRect();
    const letters = [...safeWord.querySelectorAll('i')];
    const letterBounds = letters.map(letter => letter.getBoundingClientRect());
    const random = makeRandom(601129);
    const columns = 2;
    const rows = 2;
    layer.replaceChildren();
    const pieces = document.createDocumentFragment();
    window.setTimeout(() => layer.dataset.threatShatter = 'true', leadMs);
    breach.animate([
        { opacity: 1 },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(1.12)' },
    ], { duration: 180, delay: leadMs + 390, easing: 'cubic-bezier(.35,0,.7,.2)', fill: 'forwards' });
    const makePiece = (points, index) => {
        const piece = document.createElement('div');
        piece.className = 'public-site-loader__threat-shard';
        piece.style.left = `${bounds.left}px`;
        piece.style.top = `${bounds.top}px`;
        piece.style.width = `${bounds.width}px`;
        piece.style.height = `${bounds.height}px`;
        piece.style.clipPath = `polygon(${points.map(point => `${point[0]}% ${point[1]}%`).join(', ')})`;
        piece.style.opacity = '0';
        const copy = breach.cloneNode(true);
        copy.removeAttribute('aria-label');
        copy.style.position = 'absolute';
        copy.style.inset = '0';
        copy.style.width = '100%';
        copy.style.opacity = '1';
        copy.style.visibility = 'visible';
        copy.style.transform = 'none';
        copy.style.background = 'linear-gradient(120deg, rgb(103 4 10 / 98%), rgb(29 3 6 / 96%))';
        copy.style.borderColor = 'rgb(255 54 65 / 82%)';
        copy.querySelectorAll('.public-site-loader__danger-left, .public-site-loader__danger-right').forEach((label) => {
            label.style.animation = 'none';
            label.style.transform = 'none';
            label.style.opacity = '1';
            label.style.color = '#ed5660';
            label.style.textShadow = '0 0 28px rgb(255 44 57 / 72%)';
        });
        const classification = copy.querySelector('.public-site-loader__breach-tag');
        if (classification)
            classification.style.color = '#ff858a';
        piece.append(copy);
        pieces.append(piece);
        const side = (index % columns) < columns / 2 ? -1 : 1;
        const dx = side * (42 + random() * 180) + (random() - 0.5) * 54;
        const dy = (random() - 0.5) * Math.min(bounds.height * 1.35, 185);
        const rotation = (random() - 0.5) * 42;
        piece.animate([
            { opacity: 0, transform: 'translate(0, 0) rotate(0deg) scale(1)' },
            { opacity: 1, transform: 'translate(0, 0) rotate(0deg) scale(1)', offset: 0.02 },
            { opacity: 1, transform: `translate(${dx * 0.42}px, ${dy * 0.42}px) rotate(${rotation * 0.48}deg) scale(.96)`, offset: 0.28 },
            { opacity: 0.78, transform: `translate(${dx * 0.76}px, ${dy * 0.76}px) rotate(${rotation * 0.82}deg) scale(.84)`, offset: 0.68 },
            { opacity: 0, transform: `translate(${dx}px, ${dy}px) rotate(${rotation}deg) scale(.68)` },
        ], {
            duration: 1220,
            delay: leadMs + 390 + (index % columns) * 24 + Math.floor(index / columns) * 30,
            easing: 'cubic-bezier(.2,.76,.16,1)',
            fill: 'forwards',
        });
    };
    for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
            const x0 = column / columns * 100;
            const x1 = (column + 1) / columns * 100;
            const y0 = row / rows * 100;
            const y1 = (row + 1) / rows * 100;
            const width = x1 - x0;
            const height = y1 - y0;
            const irregularPane = [
                [x0 + random() * 5, y0 + random() * 9],
                [x0 + width * (0.34 + random() * 0.2), y0 + random() * 8],
                [x1 - random() * 6, y0 + random() * 10],
                [x1 - random() * 7, y0 + height * (0.32 + random() * 0.22)],
                [x1 - random() * 6, y1 - random() * 8],
                [x0 + width * (0.58 + random() * 0.22), y1 - random() * 9],
                [x0 + random() * 6, y1 - random() * 8],
                [x0 + random() * 7, y0 + height * (0.62 + random() * 0.2)],
            ];
            makePiece(irregularPane, row * columns + column);
        }
    }
    layer.append(pieces);
    letters.forEach((letter, index) => {
        const position = letterBounds[index];
        const startX = bounds.left + bounds.width * (0.2 + random() * 0.6) - position.left;
        const startY = bounds.top + bounds.height * (0.2 + random() * 0.6) - position.top;
        const rotation = (random() - 0.5) * 64;
        letter.animate([
            { opacity: 0, color: '#ca5058', transform: `translate(${startX}px, ${startY}px) rotate(${rotation}deg) scale(.42)`, filter: 'blur(3px)' },
            { opacity: 1, color: '#e76468', transform: `translate(${startX * 0.32}px, ${startY * 0.32}px) rotate(${rotation * 0.35}deg) scale(1.1)`, filter: 'blur(0)', offset: 0.48 },
            { opacity: 1, color: '#89b5bf', transform: 'translate(0, 0) rotate(0deg) scale(1)', filter: 'blur(0)' },
        ], {
            duration: 1040,
            delay: leadMs + 1320 + index * 105,
            easing: 'cubic-bezier(.16,.78,.18,1)',
            fill: 'both',
        });
    });
    window.setTimeout(() => {
        layer.replaceChildren();
        delete layer.dataset.threatShatter;
    }, leadMs + 1800);
}
function createAudio(root) {
    const toggle = root.querySelector('.public-site-loader__sound');
    let context;
    let master;
    let enabled = true;
    let userInteracted = false;
    let activeMusic;
    let introStarted = false;
    let typewriterStarted = false;
    let repairOscillator;
    let repairFilter;
    let repairGain;
    let repairNoiseGain;
    const audioGains = new WeakMap();
    const assetFiles = {
        intro: 'intro-bed.wav',
        heartbeat: 'heartbeat.wav',
        data: 'data-stream.wav',
        reels: 'reel-roll.wav',
        reelBed: 'reel-bed.wav',
        scan: 'scan.wav',
        power: 'power.wav',
        assemble: 'assemble.wav',
        lockPrefix: 'lock-prefix.wav',
        lock: 'lock.wav',
        bite: 'bite.wav',
        maw: 'maw.mp3',
        glass: 'glass.wav',
        danger: 'danger.wav',
        stall: 'stall.wav',
        error: 'error.wav',
        errorStack: 'error-stack.wav',
        containment: 'containment.wav',
        seal: 'seal.wav',
        breachBed: 'breach-bed.mp3',
        collapse: 'collapse.wav',
        voidBed: 'void-bed.mp3',
        safeBed: 'safe-bed.wav',
        returnBed: 'return-bed.mp3',
        return: 'return.wav',
        ring: 'ring.wav',
        accepted: 'accepted.wav',
        denied: 'denied.wav',
        weaverSignal: 'weaver-signal.wav',
        dWarning: 'd-warning.wav',
        gunshot: 'gunshot.wav',
        impact: 'impact.wav',
        execution: 'execution.wav',
        typewriter: 'typewriter.wav',
        stamp: 'stamp.wav',
        dust: 'dust.wav',
        pressure: 'pressure.wav',
        alarm: 'alarm.wav',
        whiteout: 'whiteout.wav',
        progressLoad: 'progress-load.wav',
        chamber: 'chamber.mp3',
        light: 'light.wav',
        clock: 'clock.wav',
        stellarGather: 'stellar-gather.wav',
        waterRipple: 'water-ripple.wav',
    };
    const playingAudio = new Set();
    const preparedAudio = new Map();
    let heartbeat;
    let heartbeatUpdatedAt = -1;
    let sealAssembly;
    let sealOrbit;
    let introTypewriter;
    let dWarningSound;
    let dWarningTimer;
    let clockAmbience;
    function assetUrl(name) {
        return `/loader-audio/${assetFiles[name]}`;
    }
    function prepareAsset(name) {
        if (!enabled || preparedAudio.has(name))
            return;
        const source = new Audio(assetUrl(name));
        source.preload = 'auto';
        source.load();
        preparedAudio.set(name, source);
    }
    function playAsset(name, volume = 0.5, rate = 1, loop = false, offset = 0) {
        if (!enabled)
            return undefined;
        const audio = ensureContext();
        if (!audio || !master)
            return undefined;
        const source = preparedAudio.get(name) ?? new Audio(assetUrl(name));
        preparedAudio.delete(name);
        source.preload = 'auto';
        let media;
        try {
            media = audio.createMediaElementSource(source);
        }
        catch {
            return undefined;
        }
        const gain = audio.createGain();
        gain.gain.value = Math.max(0, Math.min(1, volume));
        media.connect(gain);
        gain.connect(master);
        audioGains.set(source, gain);
        source.volume = 1;
        source.playbackRate = rate;
        source.loop = loop;
        if (offset > 0) {
            source.addEventListener('loadedmetadata', () => {
                try {
                    source.currentTime = Math.min(offset, source.duration || offset);
                }
                catch {
                    // Metadata may not expose a seekable range for this asset.
                }
            }, { once: true });
        }
        playingAudio.add(source);
        void source.play().catch(() => { });
        source.addEventListener('ended', () => {
            playingAudio.delete(source);
            source.remove();
        }, { once: true });
        return source;
    }
    function fadeOut(source, duration = 600) {
        if (!source || !context)
            return;
        const gain = audioGains.get(source);
        if (!gain)
            return;
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0, now, Math.max(0.04, duration / 3000));
        window.setTimeout(() => {
            source.pause();
            playingAudio.delete(source);
        }, duration);
    }
    function stopDWarning() {
        if (dWarningTimer !== undefined) {
            window.clearTimeout(dWarningTimer);
            dWarningTimer = undefined;
        }
        fadeOut(dWarningSound, 180);
        dWarningSound = undefined;
    }
    function fadeIn(source, target, duration = 360) {
        if (!source || !context)
            return;
        const gain = audioGains.get(source);
        if (!gain)
            return;
        const now = context.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(target, now + duration / 1000);
    }
    function playMusic(name, volume, loop = true, offset = 0) {
        if (!enabled)
            return;
        if (activeMusic?.dataset.asset === name)
            return;
        const audio = ensureContext();
        if (!audio || !master)
            return;
        const previous = activeMusic;
        const next = preparedAudio.get(name) ?? new Audio(assetUrl(name));
        preparedAudio.delete(name);
        next.dataset.asset = name;
        next.loop = loop;
        next.preload = 'auto';
        let media;
        try {
            media = audio.createMediaElementSource(next);
        }
        catch {
            return;
        }
        const previousVolume = previous ? audioGains.get(previous)?.gain.value ?? 0 : 0;
        const gain = audio.createGain();
        gain.gain.value = 0;
        media.connect(gain);
        gain.connect(master);
        activeMusic = next;
        audioGains.set(next, gain);
        next.volume = 1;
        playingAudio.add(next);
        next.addEventListener('ended', () => playingAudio.delete(next), { once: true });
        if (offset > 0) {
            next.addEventListener('loadedmetadata', () => {
                try {
                    next.currentTime = Math.min(offset, next.duration || offset);
                }
                catch {
                    // Metadata may not expose a seekable range for this asset.
                }
            }, { once: true });
        }
        void next.play().catch(() => { });
        const startedAt = performance.now();
        const fade = (now) => {
            const progress = clamp((now - startedAt) / 520, 0, 1);
            const nextGain = audioGains.get(next);
            if (nextGain)
                nextGain.gain.value = volume * progress;
            if (previous) {
                const previousGain = audioGains.get(previous);
                if (previousGain)
                    previousGain.gain.value = previousVolume * (1 - progress);
                if (progress >= 1) {
                    previous.pause();
                    playingAudio.delete(previous);
                }
            }
            if (progress < 1 && enabled)
                window.requestAnimationFrame(fade);
        };
        window.requestAnimationFrame(fade);
    }
    function syncTime(time) {
        if (!enabled)
            return;
        if (time >= 34 && time < 36.8)
            prepareAsset('lock');
        if (time >= 35 && time < 37.35) {
            prepareAsset('power');
            prepareAsset('pressure');
        }
        if (time >= 44.6 && time < 65.5)
            prepareAsset('safeBed');
        if (time >= 49.2 && time < 55.8) {
            prepareAsset('voidBed');
            prepareAsset('collapse');
        }
        if (time >= 64 && time < 66.5)
            prepareAsset('stellarGather');
        if (time >= 68 && time < 70.7)
            prepareAsset('waterRipple');
        const music = time >= 82.7
            ? 'returnBed'
            : time >= 65.5
                ? 'safeBed'
                : time >= 58.6
                    ? 'voidBed'
                    : time >= 44.6
                        ? 'breachBed'
                        : time >= 25
                            ? 'reelBed'
                            : time >= 18.1
                                ? 'reels'
                                : 'intro';
        const musicStart = music === 'returnBed'
            ? 82.7
            : music === 'safeBed'
                ? 65.5
                : music === 'voidBed'
                    ? 58.6
                    : music === 'breachBed'
                        ? 44.6
                        : music === 'reelBed'
                            ? 25
                            : music === 'reels'
                                ? 18.1
                                : 0;
        const offset = music === 'intro'
            ? time % 25.43
            : music === 'reels'
                ? (time - musicStart) % 10.98
                : music === 'reelBed'
                    ? (time - musicStart) % 8.38
                    : music === 'returnBed'
                        ? 72
                        : Math.max(0, time - musicStart);
        const musicVolume = music === 'reels' ? 0.016 : music === 'reelBed' ? 0.025 : music === 'intro' ? 0.085 : 0.07;
        playMusic(music, musicVolume, true, offset);
        if (time >= 0.55 && time < 26 && !typewriterStarted) {
            typewriterStarted = true;
            introTypewriter = playAsset('typewriter', 0.12, 1.08, false, time - 0.55);
        }
        if (!introStarted) {
            introStarted = true;
            heartbeat = playAsset('heartbeat', Math.min(0.145, 0.05 + clamp(time / 60, 0, 1) * 0.095), 1, true, time % 45.34);
        }
    }
    function syncRiskLevel(time) {
        const second = Math.floor(time);
        if (heartbeat && second !== heartbeatUpdatedAt) {
            heartbeatUpdatedAt = second;
            const gain = audioGains.get(heartbeat);
            if (gain)
                gain.gain.setTargetAtTime(time >= 59.05 ? 0 : Math.min(0.145, 0.05 + clamp(time / 60, 0, 1) * 0.095), context?.currentTime ?? 0, 0.38);
        }
        if (clockAmbience && time >= 59.3 && time < 65.5) {
            const pressure = clamp((time - 59.3) / 6.2, 0, 1);
            clockAmbience.playbackRate = 1 + pressure * 1.05;
            audioGains.get(clockAmbience)?.gain.setTargetAtTime(0.12 + pressure * 0.2, context?.currentTime ?? 0, 0.1);
        }
    }
    function ensureContext() {
        if (!context) {
            const AudioContextConstructor = window.AudioContext;
            if (!AudioContextConstructor)
                return undefined;
            context = new AudioContextConstructor();
            master = context.createGain();
            master.gain.value = 0;
            const compressor = context.createDynamicsCompressor();
            compressor.threshold.value = -14;
            compressor.knee.value = 18;
            compressor.ratio.value = 5;
            compressor.attack.value = 0.004;
            compressor.release.value = 0.22;
            master.connect(compressor);
            compressor.connect(context.destination);
        }
        return context;
    }
    function setToggleState() {
        toggle?.setAttribute('data-enabled', String(enabled));
        toggle?.setAttribute('aria-label', enabled ? '静音' : '开启声音');
        toggle?.setAttribute('title', enabled ? '静音' : '开启声音');
    }
    function setEnabled(value) {
        const audio = ensureContext();
        if (!audio || !master)
            return;
        enabled = value;
        void audio.resume();
        master.gain.cancelScheduledValues(audio.currentTime);
        master.gain.setTargetAtTime(enabled ? 0.8 : 0, audio.currentTime, 0.08);
        if (!enabled) {
            silenceRepairAudio(.04);
            stopDWarning();
            playingAudio.forEach((source) => {
                source.pause();
                source.currentTime = 0;
            });
            playingAudio.clear();
            activeMusic = undefined;
            clockAmbience = undefined;
            heartbeat = undefined;
            introStarted = false;
            typewriterStarted = false;
            introTypewriter = undefined;
        }
        else if (activeMusic) {
            void activeMusic.play().catch(() => { });
        }
        setToggleState();
    }
    function silenceRepairAudio(fade) {
        if (!context) return;
        for (const node of [repairGain, repairNoiseGain]) {
            if (node) node.gain.setTargetAtTime(0, context.currentTime, fade);
        }
    }
    function updateRepairAudio(pressure, active) {
        if (!enabled || !active || pressure < .06) {
            silenceRepairAudio(.035);
            return;
        }
        const audio = ensureContext();
        if (!audio || !master) return;
        if (!repairOscillator) {
            if (audio.state === 'suspended') void audio.resume().catch(() => {});
            repairOscillator = audio.createOscillator();
            repairFilter = audio.createBiquadFilter();
            repairGain = audio.createGain();
            repairOscillator.type = 'sawtooth';
            repairFilter.type = 'lowpass';
            repairFilter.frequency.value = 170;
            repairFilter.Q.value = .8;
            repairGain.gain.value = 0;
            repairOscillator.connect(repairFilter);
            repairFilter.connect(repairGain);
            repairGain.connect(master);
            repairOscillator.start();
            const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
            const samples = buffer.getChannelData(0);
            const random = makeRandom(74817);
            for (let i = 0; i < samples.length; i++) {
                const pulse = Math.sin(i * 2 * Math.PI * 11 / audio.sampleRate);
                samples[i] = (random() * 2 - 1) * (.29 + .45 * pulse ** 4 + .26 * random() ** 8);
            }
            const noise = audio.createBufferSource();
            noise.buffer = buffer;
            noise.loop = true;
            const band = audio.createBiquadFilter();
            band.type = 'bandpass';
            band.frequency.value = 1830;
            band.Q.value = .62;
            repairNoiseGain = audio.createGain();
            repairNoiseGain.gain.value = 0;
            noise.connect(band).connect(repairNoiseGain).connect(master);
            noise.start();
        }
        const now = audio.currentTime;
        repairOscillator.frequency.setTargetAtTime(62 + pressure * 53, now, .045);
        repairFilter.frequency.setTargetAtTime(120 + pressure * 750, now, .055);
        repairGain.gain.setTargetAtTime(pressure ** 1.3 * .044, now, .045);
        repairNoiseGain.gain.setTargetAtTime(pressure ** 1.6 * .23, now, .047);
    }
    function playRepairLock() {
        silenceRepairAudio(.012);
        if (!enabled || !context || !master) return;
        playAsset('lock', .34, 1.09);
        const now = context.currentTime;
        const overtone = context.createOscillator();
        const envelope = context.createGain();
        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(132, now);
        overtone.frequency.exponentialRampToValueAtTime(58, now + .24);
        envelope.gain.setValueAtTime(.001, now);
        envelope.gain.exponentialRampToValueAtTime(.24, now + .024);
        envelope.gain.exponentialRampToValueAtTime(.001, now + .36);
        overtone.connect(envelope).connect(master);
        overtone.start(now);
        overtone.stop(now + .38);
    }
    function playCue(type) {
        if (!enabled)
            return;
        if (type === 'clock-lock') {
            playAsset('lock', .27, .88);
        }
        else if (type === 'rock-impact') {
            playAsset('impact', 0.22, 1.1);
        }
        else if (type === 'transfer-complete') {
            playAsset('lock', 0.26, 0.98);
        }
        else if (type === 'ignition') {
            playAsset('pressure', 0.28, 0.82);
            playAsset('power', 0.18, 0.83);
        }
        else if (type === 'ring-passage') {
            playAsset('scan', .18, .74);
        }
        else if (type === 'relay-shadow') {
            playAsset('pressure', .24, .70);
        }
        else if (type === 'relay-retry') {
            playAsset('scan', .19, .91);
            playAsset('error', .2, .78);
        }
        else if (type === 'scan') {
            playAsset('scan', 0.32);
        }
        else if (type === 'power-on') {
            playAsset('power', 0.34, 0.94);
        }
        else if (type === 'update') {
            playAsset('data', 0.16, 1.04);
        }
        else if (type === 'assemble') {
            sealAssembly = playAsset('assemble', 0.12);
        }
        else if (type === 'orbit') {
            fadeOut(sealAssembly, 720);
            sealOrbit = playAsset('assemble', 0.07, 0.82);
            fadeIn(sealOrbit, 0.07, 380);
        }
        else if (type === 'release') {
            fadeOut(sealAssembly, 560);
            fadeOut(sealOrbit, 820);
            const release = playAsset('seal', 0.075, 0.86);
            fadeIn(release, 0.075, 420);
        }
        else if (type === 'lock') {
            playAsset('lock', 0.46, 1.03);
        }
        else if (type === 'reels') {
            playMusic('reels', 0.016, true, 0);
        }
        else if (type === 'reels-stop') {
            playMusic('reelBed', 0.025, true, 0);
        }
        else if (type === 'containment') {
            playMusic('reelBed', 0.025, true, 0);
            playAsset('containment', 0.16);
            playAsset('progressLoad', 0.55, 0.92);
            playAsset('seal', 0.22);
        }
        else if (type === 'stall') {
            playAsset('stall', 0.42);
            playAsset('pressure', 0.18);
            return;
        }
        else if (type === 'error-stack') {
            playAsset('alarm', 0.1);
            return;
        }
        else if (type === 'error') {
            playAsset('error', 0.17, 0.92);
            return;
        }
        else if (type === 'fracture') {
            playAsset('glass', 0.42);
            playAsset('errorStack', 0.11);
            return;
        }
        else if (type === 'breach') {
            playMusic('breachBed', 0.07, true, 0);
            playAsset('alarm', 0.13, 0.9);
            return;
        }
        else if (type === 'danger-class') {
            playAsset('danger', 0.38, 1.04);
            return;
        }
        else if (type === 'correction') {
            playAsset('bite', 0.6);
            playAsset('glass', 0.42);
            return;
        }
        else if (type === 'maw-intro') {
            playAsset('maw', 0.36, 0.94);
            return;
        }
        else if (type === 'collapse') {
            playAsset('collapse', 0.46, 0.9);
            playMusic('voidBed', 0.07, true, 0);
            return;
        }
        else if (type === 'safe') {
            playMusic('safeBed', 0.07, true, 0);
            playAsset('light', 0.22);
            if (clockAmbience && context)
                audioGains.get(clockAmbience)?.gain.setTargetAtTime(0.02, context.currentTime, 0.2);
            return;
        }
        else if (type === 'clock-start') {
            clockAmbience = playAsset('clock', 0.12, 1, true);
            fadeIn(clockAmbience, 0.12, 280);
            return;
        }
        else if (type === 'stellar-gather') {
            playAsset('stellarGather', 0.19);
            return;
        }
        else if (type === 'water-ripple') {
            playAsset('waterRipple', 0.22);
            return;
        }
        else if (type === 'return') {
            fadeOut(clockAmbience, 1100);
            clockAmbience = undefined;
            playAsset('return', 0.16);
            playAsset('dust', 0.18, 0.9);
            return;
        }
        else if (type === 'stamp') {
            playAsset('stamp', 0.55);
            return;
        }
        else if (type === 'auth') {
            playAsset('ring', 0.16);
            return;
        }
    }
    function playOutcome(outcome, clearance) {
        if (outcome === 'success') {
            playAsset('accepted', 0.42);
            window.setTimeout(playRing, 1600);
        }
        else {
            playAsset('denied', 0.38, 1.04);
        }
    }
    function playGunshot() {
        if (!enabled)
            return;
        playAsset('gunshot', 0.12, 1.08);
        window.setTimeout(() => playAsset('impact', 0.34, 1.06), 260);
    }
    function playPrefixLock(index) {
        playAsset('lockPrefix', 0.32, 0.96 + index * 0.025);
    }
    function playClearance(level) {
        stopDWarning();
        if (level === 'weaver') playAsset('weaverSignal', 0.28);
        else if (level === 'navigator') playAsset('ring', 0.22);
        else playAsset('scan', 0.23);
    }
    function playWhiteout() {
        playMusic('whiteout', 0.14, false, 0);
        playAsset('execution', 0.42, 1.02);
    }
    function playRing() {
        playAsset('ring', 0.18, 0.85);
    }
    function playTypewriter() {
        const audio = playAsset('typewriter', 0.17, 1.55);
        if (audio) {
            window.setTimeout(() => {
                audio.pause();
                playingAudio.delete(audio);
            }, 180);
        }
    }
    function stopIntroTypewriter() {
        fadeOut(introTypewriter, 260);
        introTypewriter = undefined;
    }
    function playChamber() {
        playAsset('chamber', 0.25, 1.04);
    }
    function fadeMusic() {
        if (!activeMusic || !context)
            return;
        audioGains.get(activeMusic)?.gain.setTargetAtTime(0, context.currentTime, 0.18);
    }
    function fadeAndStop(duration = 1200) {
        if (!context)
            return;
        const now = context.currentTime;
        playingAudio.forEach((source) => {
            const gain = audioGains.get(source);
            gain?.gain.setTargetAtTime(0, now, duration / 6000);
            window.setTimeout(() => {
                source.pause();
                playingAudio.delete(source);
            }, duration);
        });
    }
    toggle?.addEventListener('click', () => {
        userInteracted = true;
        setEnabled(!enabled);
    });
    root.addEventListener('pointerdown', (event) => {
        if (userInteracted || event.target.closest('.public-site-loader__sound'))
            return;
        userInteracted = true;
        setEnabled(true);
    });
    setToggleState();
    window.requestIdleCallback?.(() => ensureContext(), { timeout: 1500 });
    return {
        playCue,
        playOutcome,
        playGunshot,
        playPrefixLock,
        playClearance,
        playWhiteout,
        playChamber,
        playRing,
        fadeMusic,
        playTypewriter,
        stopIntroTypewriter,
        stopDWarning,
        fadeAndStop,
        setEnabled,
        updateRepairAudio,
        playRepairLock,
        syncTime,
        syncRiskLevel,
        get enabled() { return enabled; },
        get userInteracted() { return userInteracted; },
    };
}
function seedScanLines(root) {
    const random = makeRandom(42106);
    root.querySelectorAll('.public-site-loader__frame-lines i').forEach((line) => {
        const vertical = random() > 0.72;
        line.style.left = `${Math.round(random() * 100)}%`;
        line.style.top = `${Math.round(7 + random() * 86)}%`;
        line.style.width = vertical ? '1px' : `${Math.round(5 + random() * 22)}vw`;
        line.style.height = vertical ? `${Math.round(5 + random() * 18)}vh` : (random() > 0.82 ? '2px' : '1px');
        line.style.animationDuration = `${(0.72 + random() * 0.76).toFixed(2)}s`;
        line.style.animationDelay = `${(random() * 1.45).toFixed(2)}s`;
    });
}
function initializeField(canvas, root) {
    const foundContext = canvas.getContext('2d', { alpha: false });
    if (!foundContext)
        return () => { };
    const context = foundContext;
    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let lastSeconds = 0;
    const stars = [];
    const random = makeRandom(90210);
    function resize() {
        const bounds = canvas.getBoundingClientRect();
        width = bounds.width;
        height = bounds.height;
        pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
        canvas.width = Math.floor(width * pixelRatio);
        canvas.height = Math.floor(height * pixelRatio);
        context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        stars.length = 0;
        for (let index = 0; index < 150; index++)
            stars.push({ x: random(), y: random(), radius: 0.35 + random() * 1.25, phase: random() * Math.PI * 2, speed: 0.35 + random() * 0.8 });
        draw(lastSeconds);
    }
    function draw(seconds) {
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        context.clearRect(0, 0, width, height);
        const phase = root.dataset.phase ?? 'blackout';
        if (phase === 'blackout') {
            context.fillStyle = '#000000';
            context.fillRect(0, 0, width, height);
            return;
        }
        const isVoid = phase === 'safe' || phase === 'safe-form' || phase === 'white-pause';
        const returning = phase === 'return' || phase === 'return-handoff';
        const isFault = ['stall', 'fracture', 'breach', 'correction', 'purged'].includes(phase);
        const isDark = phase === 'purged';
        const faultStrength = isFault ? clamp((seconds - 35) / 13, 0.2, 1) : 0;
        context.fillStyle = isDark ? '#05080d' : isVoid ? '#ffffff' : '#f5fbff';
        context.fillRect(0, 0, width, height);
        const gridSpacing = width < 600 ? 54 : 76;
        const ink = isDark ? 'rgba(105,198,255,.18)' : isVoid ? 'rgba(34,125,191,.10)' : 'rgba(36,137,203,.13)';
        context.lineWidth = 1;
        context.strokeStyle = ink;
        context.beginPath();
        for (let x = gridSpacing; x < width; x += gridSpacing) {
            context.moveTo(x + 0.5, 0);
            context.lineTo(x + 0.5, height);
        }
        for (let y = gridSpacing; y < height; y += gridSpacing) {
            context.moveTo(0, y + 0.5);
            context.lineTo(width, y + 0.5);
        }
        context.stroke();
        // Star lanes and packet pulses replace the falling-number backdrop.
        const twinkle = seconds * 1.6;
        for (const star of stars) {
            const alpha = 0.16 + (Math.sin(twinkle * star.speed + star.phase) + 1) * 0.17;
            context.fillStyle = isDark ? `rgba(144,220,255,${alpha})` : `rgba(32,131,204,${isVoid ? alpha * 0.72 : alpha})`;
            context.beginPath();
            context.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
            context.fill();
        }
        const centerX = width * 0.5;
        const centerY = height * 0.53;
        const earthRadius = Math.min(width, height) * 0.145;
        const orbitColor = isDark ? 'rgba(105,215,255,.5)' : isFault ? 'rgba(14,94,158,.32)' : 'rgba(19,129,204,.32)';
        context.save();
        context.translate(centerX, centerY);
        context.strokeStyle = orbitColor;
        context.lineWidth = 1;
        for (const [rx, ry, rotation] of [[width * .34, height * .24, -.18], [width * .43, height * .34, .12], [width * .24, height * .38, -.44]]) {
            context.save();
            context.rotate(rotation);
            context.beginPath();
            context.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            context.stroke();
            const angle = seconds * .35 + rotation * 3;
            const px = Math.cos(angle) * rx;
            const py = Math.sin(angle) * ry;
            context.fillStyle = '#21a9f1';
            context.shadowColor = '#43caff';
            context.shadowBlur = isFault ? 16 : 10;
            context.beginPath();
            context.arc(px, py, 2.6, 0, Math.PI * 2);
            context.fill();
            context.shadowBlur = 0;
            context.restore();
        }
        // Point-cloud Earth: latitude bands and a sparse illuminated night side.
        for (let row = -7; row <= 7; row++) {
            const latitude = row / 8;
            const span = Math.sqrt(Math.max(0, 1 - latitude * latitude));
            for (let column = -10; column <= 10; column++) {
                const longitude = column / 11;
                if (((row * 17 + column * 13 + 400) % 5) > 1 && Math.abs(longitude) > .72) continue;
                const x = centerX + longitude * span * earthRadius;
                const y = centerY + latitude * earthRadius;
                const pulse = .5 + .5 * Math.sin(seconds * 2 + row * 1.7 + column * .8);
                context.fillStyle = isDark ? `rgba(136,229,255,${.38 + pulse * .56})` : `rgba(29,144,214,${(isVoid ? .13 : .2) + pulse * (isVoid ? .2 : .48)})`;
                context.beginPath();
                context.arc(x, y, (column % 4 === 0 ? 1.5 : 1), 0, Math.PI * 2);
                context.fill();
            }
        }
        context.strokeStyle = isDark ? 'rgba(113,229,255,.8)' : 'rgba(46,170,230,.65)';
        context.beginPath();
        context.ellipse(centerX, centerY, earthRadius * 1.05, earthRadius * .34, -.15, 0, Math.PI * 2);
        context.stroke();
        // A ringed planet and a banded gas giant establish scale without covering the UI.
        const saturnX = width * .14 + Math.sin(seconds * .12) * 12;
        const saturnY = height * .24;
        const saturnR = Math.min(width, height) * .055;
        context.save();
        context.translate(saturnX, saturnY);
        context.rotate(-.22);
        context.strokeStyle = isDark ? 'rgba(180,239,255,.54)' : 'rgba(37,153,211,.42)';
        context.lineWidth = Math.max(2, saturnR * .19);
        context.beginPath(); context.ellipse(0, 0, saturnR * 1.9, saturnR * .62, 0, 0, Math.PI * 2); context.stroke();
        context.fillStyle = isDark ? '#b8edff' : '#d5f1ff';
        context.beginPath(); context.arc(0, 0, saturnR * .55, 0, Math.PI * 2); context.fill();
        context.restore();
        const jupiterX = width * .86 + Math.sin(seconds * .09 + 1) * 16;
        const jupiterY = height * .73;
        const jupiterR = Math.min(width, height) * .105;
        context.fillStyle = isDark ? 'rgba(157,221,255,.1)' : 'rgba(66,163,219,.08)';
        context.beginPath(); context.arc(jupiterX, jupiterY, jupiterR, 0, Math.PI * 2); context.fill();
        context.save();
        context.beginPath(); context.arc(jupiterX, jupiterY, jupiterR, 0, Math.PI * 2); context.clip();
        for (let band = -4; band <= 4; band++) {
            context.fillStyle = isDark ? `rgba(174,232,255,${.08 + (band % 2 === 0 ? .08 : 0)})` : `rgba(33,138,196,${.06 + (band % 2 === 0 ? .06 : 0)})`;
            context.fillRect(jupiterX - jupiterR, jupiterY + band * jupiterR * .35, jupiterR * 2, jupiterR * .12);
        }
        context.restore();
        context.restore();
        // Three engine plumes pulse outward from the lower limb of the point-cloud Earth.
        if (!isDark) {
            const plumePulse = .58 + .42 * Math.sin(seconds * (isFault ? 7 : 2.2));
            for (let engine = -1; engine <= 1; engine++) {
                const ex = centerX + engine * earthRadius * .48;
                const ey = centerY + earthRadius * .72;
                const length = earthRadius * (.65 + plumePulse * .35);
                const plume = context.createLinearGradient(ex, ey, ex, ey + length);
                plume.addColorStop(0, `rgba(35,181,244,${isVoid ? .28 : .54 + plumePulse * .3})`);
                plume.addColorStop(1, 'rgba(58,201,255,0)');
                context.fillStyle = plume;
                context.beginPath(); context.moveTo(ex - 4, ey); context.lineTo(ex + 4, ey); context.lineTo(ex + 1, ey + length); context.lineTo(ex - 1, ey + length); context.closePath(); context.fill();
            }
        }
        // The fault becomes a cluster of matte black missing pieces, edged by broken blue signal.
        if (faultStrength > 0) {
            const biteX = width * (.63 + Math.sin(seconds * 2.3) * .015);
            const biteY = height * .48;
            const biteSize = Math.min(width, height) * (.06 + faultStrength * .12);
            context.save();
            context.translate(biteX, biteY);
            context.rotate(-.18 + Math.sin(seconds * 4) * .025);
            context.fillStyle = `rgba(5,12,22,${.72 + faultStrength * .25})`;
            context.beginPath();
            context.moveTo(-biteSize * .45, -biteSize * .7); context.lineTo(-biteSize * .12, -biteSize * .35);
            context.lineTo(biteSize * .1, -biteSize * .82); context.lineTo(biteSize * .22, -biteSize * .22);
            context.lineTo(biteSize * .68, -biteSize * .08); context.lineTo(biteSize * .26, biteSize * .18);
            context.lineTo(biteSize * .48, biteSize * .62); context.lineTo(-biteSize * .08, biteSize * .32);
            context.lineTo(-biteSize * .5, biteSize * .72); context.lineTo(-biteSize * .32, biteSize * .08);
            context.lineTo(-biteSize * .72, -biteSize * .2); context.closePath(); context.fill();
            context.strokeStyle = `rgba(42,174,244,${.38 + faultStrength * .5})`;
            context.lineWidth = 1.5;
            context.stroke();
            for (let piece = 0; piece < 7; piece++) {
                const drift = seconds * (12 + piece * 2);
                const px = Math.sin(piece * 23 + drift) * biteSize * 1.8;
                const py = Math.cos(piece * 19 + drift * .72) * biteSize * 1.35;
                context.fillStyle = `rgba(4,10,18,${.5 + faultStrength * .4})`;
                context.fillRect(px, py, biteSize * (.12 + (piece % 3) * .05), biteSize * (.05 + (piece % 2) * .035));
            }
            context.restore();
        }
        if (isDark || isVoid) return;
        const scanY = ((seconds * 22) % Math.max(height, 1));
        context.fillStyle = isFault ? 'rgba(13,81,133,.12)' : 'rgba(17,142,207,.09)';
        context.fillRect(0, scanY, width, 1.5);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });
    return (seconds) => {
        lastSeconds = seconds;
        draw(seconds);
    };
}
function updateClock(root) {
    const value = root.querySelector('.public-site-loader__clock b');
    if (!value)
        return () => { };
    let lastSecond = -1;
    return () => {
        const date = new Date();
        const second = Math.floor(date.getTime() / 1000);
        if (second === lastSecond)
            return;
        lastSecond = second;
        value.textContent = [date.getHours(), date.getMinutes(), date.getSeconds()]
            .map(part => String(part).padStart(2, '0'))
            .join(':');
    };
}
export function createPublicSiteLoader() {
    const foundRoot = document.querySelector('#public-site-loader');
    if (!foundRoot)
        return { markAppReady() { }, markAppFailed() { } };
    const root = foundRoot;
    const shards = createSealShards(root);
    seedGlassShards(root);
    seedMawGlitches(root);
    seedOpeningStatic(root);
    const canvas = root.querySelector('.public-site-loader__field');
    const drawField = canvas ? createCinematicField(canvas, root) : () => { };
    const refreshClock = updateClock(root);
    const audio = createAudio(root);
    const openingLines = [...root.querySelectorAll('[data-opening-line]')];
    const openingProgress = root.querySelector('.public-site-loader__opening-progress i');
    const openingPercent = root.querySelector('.public-site-loader__opening-readout b');
    const inboundSignal = root.querySelector('.public-site-loader__signal');
    const identityPanel = root.querySelector('.public-site-loader__identity');
    const openingStatic = root.querySelector('.public-site-loader__opening-static');
    const localStateTargets = {
        mawPrep: [root.querySelector('.public-site-loader__shadow-maw')],
        maw: [root.querySelector('.public-site-loader__shadow-maw'), root.querySelector('.public-site-loader__vignette')],
        bite: [
            root.querySelector('.public-site-loader__shadow-maw'),
            root.querySelector('.public-site-loader__bite-veil'),
            root.querySelector('.public-site-loader__glass-shards'),
            root.querySelector('.public-site-loader__transition-shards'),
            root.querySelector('.public-site-loader__danger-left'),
            root.querySelector('.public-site-loader__danger-right'),
        ],
    };
    function setLocalState(targets, attribute, value) {
        for (const target of targets) {
            if (target?.getAttribute(attribute) !== value)
                target?.setAttribute(attribute, value);
        }
    }
    const restorationLines = [...root.querySelectorAll('[data-restoration-line]')];
    const starfield = root.querySelector('.public-site-loader__starfield');
    if (starfield) {
        const random = makeRandom(2000);
        for (let index = 0; index < 18; index++) {
            const star = document.createElement('i');
            const angle = random() * Math.PI * 2;
            const radius = 22 + Math.sqrt(random()) * 42;
            star.className = index % 6 === 0 ? 'public-site-loader__star public-site-loader__star--bright' : 'public-site-loader__star';
            star.style.setProperty('--star-x', `${(Math.cos(angle) * radius).toFixed(1)}vw`);
            star.style.setProperty('--star-y', `${(Math.sin(angle) * radius).toFixed(1)}vh`);
            star.style.setProperty('--star-delay', `${Math.round(random() * 1250)}ms`);
            starfield.append(star);
        }
    }
    const skipButton = root.querySelector('.public-site-loader__skip');
    const containmentBar = root.querySelector('.public-site-loader__progress');
    const startButton = root.querySelector('.public-site-loader__start');
    const authButton = root.querySelector('.public-site-loader__authenticate');
    const authTitle = root.querySelector('.public-site-loader__authorization-title');
    const authStepLabel = root.querySelector('.public-site-loader__authorization-step');
    const authFooter = root.querySelector('.public-site-loader__authorization-foot');
    const identityCopies = [...root.querySelectorAll('.public-site-loader__identity-copy')];
    const errorField = root.querySelector('.public-site-loader__error-field');
    const collapseField = root.querySelector('.public-site-loader__collapse');
    const bootLines = [...root.querySelectorAll('.public-site-loader__boot-line')];
    const riskDocument = root.querySelector('.public-site-loader__risk-document');
    const riskScrollHint = root.querySelector('.public-site-loader__risk-scroll-hint');
    const riskScrollMain = riskScrollHint?.querySelector('span') ?? null;
    const riskScrollCn = riskScrollHint?.querySelector('i') ?? null;
    const riskHeading = root.querySelector('.public-site-loader__risk-heading-en');
    const riskEnglish = [...root.querySelectorAll('.public-site-loader__risk-copy-en')];
    const riskChinese = [...root.querySelectorAll('.public-site-loader__risk-copy-cn')];
    const digits = [...root.querySelectorAll('.public-site-loader__digits i')];
    const digitReels = createDigitReels(digits);
    const prefixReels = createPrefixReels(root);
    const finalDigitLock = 19.2 + (digits.length - 1) * 1.42;
    const prefixLockTimes = [18.4, 19.25, 20.08, 20.48, 21.32, finalDigitLock - 1.04, finalDigitLock - 0.28];
    const percent = root.querySelector('.public-site-loader__containment-meta b');
    const recordNoteTitle = root.querySelector('.public-site-loader__record-note strong');
    const recordNoteDetail = root.querySelector('.public-site-loader__record-note span');
    const designation = root.querySelector('.public-site-loader__designation');
    const containmentStatus = root.querySelector('.public-site-loader__containment-status');
    const clockReadout = root.querySelector('.echo-clock__readout');
    const result = root.querySelector('.public-site-loader__result');
    const replayLine = root.querySelector('.public-site-loader__boot-line:last-child span');
    applyEchoData(root);
    seedScanLines(root);
    if (errorField) {
        for (let index = 0; index < 72; index++) {
            const error = document.createElement('span');
            error.textContent = index % 7 === 0 ? '校验失败 // 重试中断' : index % 3 === 0 ? '会话信号错误' : '接续错误';
            error.style.left = `${(index * 47 + 11) % 95}%`;
            error.style.top = `${(index * 31 + 8) % 94}%`;
            error.style.setProperty('--error-delay', `${index * 225}ms`);
            errorField.append(error);
        }
    }
    if (collapseField) {
        const random = makeRandom(2400);
        for (let index = 0; index < 144; index++) {
            const row = Math.floor(index / 16);
            const column = index % 16;
            const distance = Math.hypot((column - 7.5) / 7.5, (row - 4) / 4) / Math.SQRT2;
            const delay = 180 + Math.round(clamp(distance + random() * .13, 0, 1) * 3050);
            const pixel = document.createElement('i');
            pixel.style.setProperty('--pixel-delay', `${delay}ms`);
            collapseField.append(pixel);
        }
    }
    let appReady = true;
    let appFailed = false;
    let branchComplete = false;
    let branchStarted = false;
    let forcedAuth = false;
    let fragmentsStarted = false;
    let threatShatterStarted = false;
    let restorationStarted = false;
    let bootTypingStarted = false;
    let holdStartedAt;
    let holdAnimationFrame = 0;
    let skipHintTimer;
    let nextCue = 0;
    let nextLogReplay = 12;
    let logReplayCount = 0;
    let animationFrame = 0;
    let clearanceSelected = '';
    let riskCopyComplete = false;
    let riskReachedBottom = false;
    let authorizationStep = 'clearance';
    let clearancePromptStarted = false;
    let riskSequence = 0;
    const typingTimers = new WeakMap();
    const openingLinesStarted = new Set();
    let absoluteStart = performance.now();
    let started = false;
    let repairReady = false;
    let repairComplete = false;
    let skippedToRepair = false;
    let repairHoldAt = 0;
    let repairHeldMs = 0;
    function typeBootLines(index = 0) {
        if (index >= bootLines.length)
            return;
        const line = bootLines[index];
        const typed = line.querySelector('.public-site-loader__typed');
        const status = line.querySelector('.public-site-loader__typed-status');
        if (!typed) {
            typeBootLines(index + 1);
            return;
        }
        const copy = typed.dataset.copy ?? typed.textContent ?? '';
        typed.dataset.copy = copy;
        typed.textContent = '';
        typed.style.animation = 'none';
        typed.style.clipPath = 'none';
        if (status) {
            status.style.animation = 'none';
            status.textContent = status.dataset.workingStatus ?? status.textContent;
            status.dataset.workingStatus = status.textContent ?? '';
            status.dataset.visible = 'true';
            status.dataset.progress = 'working';
            status.style.opacity = '1';
        }
        bootLines.forEach((otherLine, lineIndex) => {
            if (lineIndex > index) {
                otherLine.dataset.waiting = 'true';
                const otherTyped = otherLine.querySelector('.public-site-loader__typed');
                if (otherTyped)
                    otherTyped.textContent = '';
                const otherStatus = otherLine.querySelector('.public-site-loader__typed-status');
                if (otherStatus)
                    otherStatus.style.opacity = '0';
            }
        });
        delete line.dataset.waiting;
        line.dataset.typing = 'true';
        let character = 0;
        const typeNext = () => {
            typed.textContent = copy.slice(0, character);
            if (character < copy.length) {
                character++;
                window.setTimeout(typeNext, 32);
                return;
            }
            delete line.dataset.typing;
            line.dataset.typed = 'true';
            if (status) {
                const completeStatus = () => {
                    status.textContent = status.dataset.finalStatus ?? '已就绪';
                    status.dataset.progress = 'complete';
                    status.dataset.visible = 'true';
                    status.style.opacity = '1';
                };
                const waitForProgress = status.dataset.finalStatus === 'PENDING'
                    ? Math.max(0, 7200 - (performance.now() - absoluteStart))
                    : 0;
                window.setTimeout(completeStatus, waitForProgress);
            }
            if (index + 1 < bootLines.length)
                window.setTimeout(() => typeBootLines(index + 1), 1800);
            else
                audio.stopIntroTypewriter();
        };
        typeNext();
    }
    function typeOpeningLine(key, copy, interval) {
        const line = openingLines.find(element => element.dataset.openingLine === key);
        if (!line)
            return;
        line.dataset.typing = 'true';
        const characters = Array.from(copy);
        let index = 0;
        const typeNext = () => {
            line.textContent = characters.slice(0, index).join('');
            if (index >= characters.length) {
                line.dataset.complete = 'true';
                delete line.dataset.typing;
                return;
            }
            index++;
            window.setTimeout(typeNext, interval);
        };
        typeNext();
    }
    let openingProgressComplete = false;
    let lastOpeningPercent = '';
    function updateOpening(time) {
        if (time >= 0.55 && !openingLinesStarted.has('data')) {
            openingLinesStarted.add('data');
            typeOpeningLine('data', 'DSH 智能中枢启动 // 本机会话接续协议', 42);
        }
        if (time >= 3.2 && !openingLinesStarted.has('site')) {
            openingLinesStarted.add('site');
            typeOpeningLine('site', `本机节点 · ${window.__ECHO?.sessions ?? 0} 条会话 · 已运行 ${window.__ECHO?.days ?? 0} 天`, 36);
        }
        if (time >= 5.6 && !openingLinesStarted.has('welcome')) {
            openingLinesStarted.add('welcome');
            typeOpeningLine('welcome', '欢迎回来。正在连接会话记忆。', 44);
        }
        const progress = clamp((time - 0.55) / (7.2 - 0.55), 0, 1);
        if (openingProgress && !openingProgressComplete)
            openingProgress.style.transform = `scaleX(${progress})`;
        if (progress >= 1)
            openingProgressComplete = true;
        const percentCopy = `${Math.round(progress * 100).toString().padStart(2, '0')}%`;
        if (openingPercent && percentCopy !== lastOpeningPercent) {
            openingPercent.textContent = percentCopy;
            lastOpeningPercent = percentCopy;
        }
    }
    function beginRestorationCopy() {
        if (restorationStarted)
            return;
        restorationStarted = true;
        const firstLine = typeAuthCopy(restorationLines[0] ?? null, '会话信号已重新接入 DSH 中枢。', 0.24, 0.042);
        typeAuthCopy(restorationLines[1] ?? null, '选择工作台身份，继续原有会话与模型操作。', firstLine + 0.22, 0.042);
    }
    function containmentProgress(time) {
        if (time < 28.2)
            return 0;
        if (time < 33.4)
            return 95 * (clamp((time - 28.2) / 5.2, 0, 1) ** 0.7);
        if (time < 34.4)
            return 95 + (time - 33.4);
        if (time < 35.75)
            return 96 + (time - 34.4) / 1.35 * 2;
        if (time < 36.8)
            return 98 + (time - 35.75) / 1.05 * 2;
        return 100;
    }
    function typeAuthCopy(element, text, delay, speed, onProgress, playSound = true) {
        if (!element)
            return delay;
        const previousTimer = typingTimers.get(element);
        if (previousTimer !== undefined)
            window.clearTimeout(previousTimer);
        element.classList.remove('is-typing');
        element.textContent = '';
        const characters = Array.from(text);
        const duration = Math.max(0.7, characters.length * speed);
        void element.offsetWidth;
        let index = 0;
        const typeNextCharacter = () => {
            if (index === 0) {
                element.classList.add('is-typing');
                if (playSound)
                    audio.playTypewriter();
            }
            element.textContent = characters.slice(0, index).join('');
            onProgress?.();
            if (index >= characters.length) {
                element.classList.remove('is-typing');
                typingTimers.delete(element);
                return;
            }
            index++;
            const timer = window.setTimeout(typeNextCharacter, Math.max(12, speed * 1000));
            typingTimers.set(element, timer);
        };
        const startTimer = window.setTimeout(typeNextCharacter, delay * 1000);
        typingTimers.set(element, startTimer);
        return delay + duration;
    }
    function setAuthButton(label, enabled) {
        if (!authButton)
            return;
        authButton.innerHTML = `${label} <span aria-hidden="true">→</span>`;
        authButton.disabled = !enabled;
    }
    function beginRiskNotice() {
        clearancePromptStarted = true;
        const sequence = ++riskSequence;
        let scrollFrame = 0;
        const followRiskTyping = () => {
            if (scrollFrame || !riskDocument)
                return;
            scrollFrame = window.requestAnimationFrame(() => {
                scrollFrame = 0;
                if (sequence === riskSequence && authorizationStep === 'risk')
                    riskDocument.scrollTop = riskDocument.scrollHeight;
            });
        };
        authorizationStep = 'risk';
        root.dataset.authStep = 'risk';
        root.dataset.riskRead = 'false';
        root.dataset.riskCopyComplete = 'false';
        if (authFooter)
            authFooter.textContent = '步骤 01 / 阅读连接说明';
        riskCopyComplete = false;
        riskReachedBottom = false;
        riskDocument?.scrollTo({ top: 0 });
        if (riskScrollMain)
            riskScrollMain.textContent = '阅读至说明底部';
        if (riskScrollCn)
            riskScrollCn.textContent = '请滚动至告知书底部';
        const titleDuration = typeAuthCopy(authTitle, '确认进入 DSH 工作台', 0.12, 0.035);
        let cursor = typeAuthCopy(riskHeading, '本机连接说明', titleDuration + 0.08, 0.03);
        const english = [
            '跨日会话信号先于发送时间抵达本机。',
            '接续路径已恢复；记忆索引仍在解码。',
            '所选身份决定 DSH 工作台的视觉布局。',
        ];
        const chinese = [
            '中枢正在确认这段会话的来源。',
            '模型路由与会话入口将继续沿用 DSH 原有功能。',
            '确认后返回原工作台，无需重新建立会话。',
        ];
        english.forEach((copy, index) => {
            const englishEnd = typeAuthCopy(riskEnglish[index], copy, cursor, 0.015, followRiskTyping);
            const chineseEnd = typeAuthCopy(riskChinese[index], chinese[index], cursor, 0.026, followRiskTyping, false);
            cursor = Math.max(englishEnd, chineseEnd) + 0.07;
        });
        window.setTimeout(() => {
            if (sequence !== riskSequence)
                return;
            riskCopyComplete = true;
            root.dataset.riskCopyComplete = 'true';
            updateRiskGate();
        }, cursor * 1000 + 100);
    }
    function updateRiskGate() {
        riskReachedBottom = riskCopyComplete;
        root.dataset.riskRead = String(riskReachedBottom);
        if (riskScrollMain && riskReachedBottom && riskCopyComplete) {
            riskScrollMain.textContent = '说明已读完';
            if (riskScrollCn)
            riskScrollCn.textContent = '接续说明已读完 / 可以确认进入';
        }
        setAuthButton('确认并继续', riskCopyComplete && !!clearanceSelected);
    }
    function beginIdentityVerification() {
        authorizationStep = 'identity';
        root.dataset.authStep = 'identity';
        root.dataset.identityCopyComplete = 'false';
        if (authStepLabel)
            authStepLabel.textContent = '02';
        if (authFooter)
            authFooter.textContent = '步骤 02 / 身份确认';
        const clearance = clearanceSelected || 'listener';
        const first = identityCopies[0];
        const second = identityCopies[1];
        const firstMain = first?.querySelector('.public-site-loader__auth-copy-main') ?? null;
        const firstCn = first?.querySelector('.public-site-loader__auth-copy-cn') ?? null;
        const secondMain = second?.querySelector('.public-site-loader__auth-copy-main') ?? null;
        const secondCn = second?.querySelector('.public-site-loader__auth-copy-cn') ?? null;
        const titleDuration = typeAuthCopy(authTitle, '身份确认', 0.1, 0.035);
        const cursor = typeAuthCopy(firstMain, `已选择「${LEVEL_LABEL[clearance]}」工作台。`, titleDuration + 0.08, 0.035);
        const cursor2 = typeAuthCopy(firstCn, `回程路径「${LEVEL_LABEL[clearance]}」已确认。`, cursor + 0.08, 0.035);
        const cursor3 = typeAuthCopy(secondMain, '会话记录已准备好，可以继续。', cursor2 + 0.08, 0.035);
        const completeAt = typeAuthCopy(secondCn, '确认身份，完成这条记录。', cursor3 + 0.08, 0.035);
        setAuthButton('继续进入 DSH', false);
        window.setTimeout(() => {
            if (branchStarted || authorizationStep !== 'identity')
                return;
            root.dataset.identityCopyComplete = 'true';
            authButton?.removeAttribute('disabled');
        }, completeAt * 1000 + 100);
    }
    function enterAuthorization() {
        clearanceSelected = clearanceSelected || 'listener';
        root.dataset.clearance = clearanceSelected;
        forcedAuth = true;
        audio.syncTime(AUTH_SECONDS);
        setLocalState(localStateTargets.maw, 'data-maw', 'false');
        setLocalState(localStateTargets.bite, 'data-bite', 'false');
        setLocalState(localStateTargets.mawPrep, 'data-maw-prep', 'false');
        root.dataset.phase = 'authorization';
        root.dataset.panel = 'authorization';
        root.dataset.lockup = 'true';
        root.dataset.skipAvailable = 'false';
        skipButton?.setAttribute('disabled', '');
        containmentBar?.style.setProperty('--containment-progress', '98%');
        root.dataset.lockCount = '4';
        if (identityPanel)
            identityPanel.dataset.lockCount = '4';
        skipButton?.removeAttribute('disabled');
        authButton?.setAttribute('disabled', '');
        digits.forEach((digit, index) => {
            digit.dataset.locked = 'true';
            const reel = digitReels[index];
            if (reel) {
                reel.style.transition = 'none';
                reel.style.transform = `translateY(-${(index + 1) * 40}em)`;
            }
        });
        for (const shard of shards)
            shard.element.removeAttribute('transform');
        if (!clearancePromptStarted)
            beginRiskNotice();
    }
    function finishBranch() {
        if (branchComplete)
            return;
        branchComplete = true;
        audio.fadeAndStop();
        root.dataset.state = 'blurring';
        window.setTimeout(() => {
            root.remove();
            window.dispatchEvent(new CustomEvent('echo-archive:finished', { detail: { role: clearanceSelected || 'listener' } }));
        }, 1400);
    }
    function showSiteLoadError() {
        root.dataset.waiting = 'false';
        root.dataset.state = 'load-error';
        root.dataset.panel = 'result';
        root.dataset.phase = 'denied';
        if (!result)
            return;
        result.replaceChildren();
        const title = document.createElement('b');
        title.textContent = 'DSH 预览载入失败';
        const detail = document.createElement('p');
        detail.textContent = '插件预览未能完成，请重新载入。';
        const retry = document.createElement('button');
        retry.className = 'public-site-loader__site-retry';
        retry.type = 'button';
        retry.textContent = '重新载入预览';
        retry.addEventListener('click', () => window.location.reload());
        result.append(title, detail, retry);
    }
    function beginOutcome(outcome) {
        if (branchStarted)
            return;
        branchStarted = true;
        root.scrollTop = 0;
        root.scrollLeft = 0;
        root.dataset.outcome = outcome;
        root.dataset.panel = 'result';
        root.dataset.phase = outcome === 'success' ? 'accepted' : 'denied';
        root.dataset.skipAvailable = 'false';
        skipButton?.setAttribute('disabled', '');
        authButton?.setAttribute('disabled', '');
        const footerStatus = root.querySelector('.public-site-loader__footer-note b');
        if (footerStatus)
            footerStatus.textContent = outcome === 'success' ? '已接续' : '未接续';
        const role = clearanceSelected || 'listener';
        const roleCode = { listener: 'OBS', navigator: 'NAV', weaver: 'BLD' }[role];
        const { ending, status, graphic } = {
            listener: {
                ending: '最后一条会话回声已归档',
                status: '跨日档案 · 原会话已就绪',
                graphic: '<path pathLength="1" d="M10 50 H29 L35 44 L39 55 L45 23 L51 73 L57 36 L62 57 L67 50 H90"/><circle cx="50" cy="50" r="36"/>',
            },
            navigator: {
                ending: '环隙已标定，返航路径稳定',
                status: '航线复核 · 模型路由已就绪',
                graphic: '<ellipse cx="50" cy="50" rx="39" ry="19" transform="rotate(-32 50 50)"/><path pathLength="1" d="M15 76 Q36 37 78 34 L85 20 M78 34L66 30"/><circle cx="50" cy="50" r="6"/>',
            },
            weaver: {
                ending: '三个中继接回同一张网',
                status: '中继复核 · 工具工作台已就绪',
                graphic: '<path pathLength="1" d="M50 16L78 33V66L50 83L22 66V33ZM50 16V50M22 66L50 50L78 66"/><circle cx="50" cy="16" r="5"/><circle cx="22" cy="66" r="5"/><circle cx="78" cy="66" r="5"/>',
            },
        }[role];
        const stamp = new Date();
        const dateCode = `${String(stamp.getFullYear()).slice(-2)}${String(stamp.getMonth() + 1).padStart(2, '0')}${String(stamp.getDate()).padStart(2, '0')}`;
        const recordCode = `DSH-${dateCode}-${roleCode}-${String(stamp.getHours()).padStart(2, '0')}${String(stamp.getMinutes()).padStart(2, '0')}`;
        result.innerHTML = `<div class="public-site-loader__outcome-ring" aria-hidden="true"><span class="public-site-loader__ring-halo"></span><span class="public-site-loader__ring-outer"></span><i></i><svg class="echo-result-art" viewBox="0 0 100 100">${graphic}</svg></div><p class="public-site-loader__eyebrow">${status}</p><b>${recordCode}</b><p class="echo-outcome-copy">${LEVEL_LABEL[role]} / ${ending}</p>`;
        if (outcome === 'success') {
            audio.playOutcome(outcome, clearanceSelected);
            window.setTimeout(() => {
                root.dataset.state = 'loading';
                const ring = result.querySelector('.public-site-loader__outcome-ring');
                const ringStartedAt = performance.now();
                const ringDuration = 2200;
                const animateRing = (now) => {
                    const amount = clamp((now - ringStartedAt) / ringDuration, 0, 1);
                    ring?.style.setProperty('--ring-progress', `${(1 - (1 - amount) ** 1.45) * 100}%`);
                    if (amount < 1)
                        window.requestAnimationFrame(animateRing);
                };
                window.requestAnimationFrame(animateRing);
                window.setTimeout(() => finishBranch(), ringDuration);
            }, 800);
        }
        else {
            audio.playOutcome(outcome, clearanceSelected);
            window.setTimeout(() => {
                root.dataset.state = 'whiteout';
                audio.playWhiteout();
                window.setTimeout(() => finishBranch(), 3900);
            }, 2700);
        }
    }
    function handleAuthorization() {
        if (branchStarted)
            return;
        if (authButton?.disabled)
            return;
        if (authorizationStep === 'risk') {
            beginIdentityVerification();
            return;
        }
        if (authorizationStep === 'identity')
            beginOutcome('success');
    }
    function setHoldProgress(now) {
        if (holdStartedAt === undefined)
            return;
        const amount = clamp((now - holdStartedAt) / 920, 0, 1);
        skipButton?.style.setProperty('--hold-progress', `${amount * 100}%`);
        if (amount >= 1) {
            holdStartedAt = undefined;
            holdAnimationFrame = 0;
            skipToIdentity();
            hideSkipHint();
        }
        else {
            holdAnimationFrame = window.requestAnimationFrame(setHoldProgress);
        }
    }
    function skipToIdentity() {
        if (!skipIsAvailable()) return;
        skippedToRepair = true;
        repairReady = true;
        window.cancelAnimationFrame(animationFrame);
        audio.fadeAndStop(540);
        audio.playCue('stellar-gather');
        root.dataset.skipAvailable = 'false';
        root.dataset.skipped = 'true';
        skipButton?.setAttribute('disabled', '');
        root.dispatchEvent(new CustomEvent('echo-archive:skip-to-identity'));
    }
    function skipIsAvailable() {
        if (branchStarted || forcedAuth)
            return false;
        return root.dataset.skipAvailable === 'true';
    }
    function revealSkipHint() {
        if (!skipIsAvailable())
            return;
        root.dataset.skipHintVisible = 'true';
        skipButton?.removeAttribute('aria-hidden');
        if (skipButton)
            skipButton.tabIndex = 0;
    }
    function hideSkipHint() {
        if (skipHintTimer !== undefined) {
            window.clearTimeout(skipHintTimer);
            skipHintTimer = undefined;
        }
        delete root.dataset.skipHintVisible;
        skipButton?.setAttribute('aria-hidden', 'true');
        if (skipButton)
            skipButton.tabIndex = -1;
    }
    function startHold(event) {
        if (!skipIsAvailable())
            return;
        if (event instanceof PointerEvent && (event.button !== 0 || !event.isPrimary))
            return;
        revealSkipHint();
        holdStartedAt = performance.now();
        window.cancelAnimationFrame(holdAnimationFrame);
        holdAnimationFrame = window.requestAnimationFrame(setHoldProgress);
    }
    function cancelHold() {
        holdStartedAt = undefined;
        window.cancelAnimationFrame(holdAnimationFrame);
        holdAnimationFrame = 0;
        skipButton?.style.setProperty('--hold-progress', '0%');
        hideSkipHint();
    }
    root.addEventListener('pointerdown', startHold);
    root.addEventListener('pointerup', cancelHold);
    window.addEventListener('pointerup', cancelHold);
    window.addEventListener('pointercancel', cancelHold);
    window.addEventListener('blur', cancelHold);
    skipButton?.addEventListener('keydown', (event) => {
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) {
                startHold(event);
            }
        }
    });
    skipButton?.addEventListener('keyup', cancelHold);
    skipButton?.addEventListener('blur', cancelHold);
    authButton?.addEventListener('click', handleAuthorization);
    riskDocument?.addEventListener('scroll', updateRiskGate, { passive: true });
    const startGate = root.querySelector('.public-site-loader__start-gate');
    const startFlash = root.querySelector('.public-site-loader__start-flash');
    const drawLaunch = createLaunchRenderer(startGate);
    const launchOrigin = performance.now();
    let openingAt = null;
    const reducedLaunch = matchMedia('(prefers-reduced-motion: reduce)');
    startButton?.addEventListener('click', () => {
        if (appFailed) {
            window.location.reload();
            return;
        }
        if (started)
            return;
        audio.setEnabled(true);
        started = true;
        absoluteStart = performance.now();
        openingAt = absoluteStart;
        startGate?.setAttribute('data-started', 'true');
        startFlash?.setAttribute('data-started', 'true');
        if (startButton)
            startButton.disabled = true;
    });
    let lastContainmentCopy = '';
    let lastCalibrationValue = '';
    let lastContainmentPercent = '';
    let lastContainmentProgress = '';
    let lastFieldDraw = -Infinity;
    let nextFieldDraw = 0;
    let lastFieldPhase = '';
    let lastInboundStatus = '';
    let sealAssembled = false;
    let retiredOpening = false;
    let retiredIdentity = false;
    function render(now) {
        if (skippedToRepair)
            return;
        if (!started) {
            if (now - lastFieldDraw > 40) {
                drawLaunch(now - launchOrigin);
                if (lastFieldDraw === -Infinity)
                    startGate?.setAttribute('data-ready', 'true');
                lastFieldDraw = now;
            }
            refreshClock();
            animationFrame = window.requestAnimationFrame(render);
            return;
        }
        if (openingAt !== null) {
            const opening = (now - openingAt) / (reducedLaunch.matches ? 140 : 1250);
            if (opening < 1) drawLaunch(now - launchOrigin, opening);
            else {
                openingAt = null;
                startGate?.remove();
                startFlash?.remove();
            }
        }
        const elapsed = Math.max(0, (now - absoluteStart - repairHeldMs) / 1000);
        const naturalStoryTime = storyClock(elapsed);
        let storyTime = forcedAuth ? AUTH_SECONDS : Math.min(INTRO_SECONDS, naturalStoryTime);
        if (!forcedAuth && !repairComplete && storyTime >= REPAIR_HOLD_TIME) {
            if (!repairHoldAt)
                repairHoldAt = now;
            storyTime = REPAIR_HOLD_TIME;
            if (!repairReady) {
                repairReady = true;
                root.dispatchEvent(new CustomEvent('echo-archive:repair-ready'));
            }
        }
        if (storyTime >= 18 && !retiredOpening) {
            retiredOpening = true;
            openingStatic?.remove();
        }
        if (storyTime >= 30 && !retiredIdentity) {
            retiredIdentity = true;
            identityPanel?.remove();
        }
        updateOpening(storyTime);
        audio.syncTime(storyTime);
        audio.syncRiskLevel(storyTime);
        if (!bootTypingStarted && storyTime >= 0.55) {
            bootTypingStarted = true;
            typeBootLines();
        }
        if (!forcedAuth && storyTime >= 73.25)
            beginRestorationCopy();
        if (!forcedAuth && !branchStarted) {
            const current = [...phaseTimeline].reverse().find(item => storyTime >= item.at) ?? phaseTimeline[0];
            if (root.dataset.phase !== current.phase)
                root.dataset.phase = current.phase;
            const inboundStatus = storyTime >= 65.5 ? '已恢复'
                : storyTime >= RELAY_LOSS ? '中继失联'
                    : storyTime >= RELAY_RETRY ? '正在重试'
                        : storyTime >= RELAY_OCCLUSION ? '信号衰减'
                            : storyTime >= 17 ? '已识别'
                                : storyTime >= 7.2 ? '正在锁定'
                                    : storyTime >= 0.55 ? '已检测' : '待连接';
            if (inboundSignal && inboundStatus !== lastInboundStatus) {
                inboundSignal.textContent = inboundStatus;
                lastInboundStatus = inboundStatus;
            }
            const whiteTransition = String(storyTime >= 80.1 && storyTime < 82.7);
            if (root.dataset.whiteTransition !== whiteTransition)
                root.dataset.whiteTransition = whiteTransition;
            if (storyTime >= STAMP_START && root.dataset.voidStamp !== 'true')
                root.dataset.voidStamp = 'true';
            if (root.dataset.panel !== current.panel)
                root.dataset.panel = current.panel;
            if (current.phase === 'safe' && clockReadout) {
                const seconds = Math.ceil(22 * (1 - clamp((storyTime - 67.55) / 2.30, 0, 1)) ** 1.38);
                const value = seconds === 0 ? '24:00:00' : `23:59:${String(60 - seconds).padStart(2, '0')}`;
                if (lastCalibrationValue !== value) {
                    clockReadout.textContent = value;
                    clockReadout.dataset.locked = String(seconds === 0);
                    lastCalibrationValue = value;
                }
            }
            const lockup = String(storyTime >= 15);
            if (root.dataset.lockup !== lockup)
                root.dataset.lockup = lockup;
            const skipAvailable = String(!skippedToRepair && storyTime >= 4 && storyTime < REPAIR_HOLD_TIME);
            if (root.dataset.skipAvailable !== skipAvailable)
                root.dataset.skipAvailable = skipAvailable;
            const relay = storyTime >= RELAY_OCCLUSION;
            const signal = storyTime >= RELAY_LOSS ? 0
                : Math.round(100 * (1 - clamp((storyTime - RELAY_OCCLUSION) / (RELAY_LOSS - RELAY_OCCLUSION), 0, 1) ** .61));
            const reading = relay ? signal : containmentProgress(storyTime);
            const progress = `${reading}%`;
            if (progress !== lastContainmentProgress) {
                containmentBar?.style.setProperty('--containment-progress', progress);
                lastContainmentProgress = progress;
            }
            skipButton?.toggleAttribute('disabled', storyTime < 4);
            const containmentCopy = storyTime >= RELAY_LOSS ? 'lost'
                : storyTime >= RELAY_RETRY ? 'retry'
                    : storyTime >= RELAY_OCCLUSION ? 'shadow'
                        : storyTime >= RING_APPROACH ? 'rings'
                            : storyTime >= 38.75 ? 'escape'
                                : storyTime >= 37.35 ? 'ignition'
                                    : storyTime >= 36.8 ? 'ready'
                                        : storyTime >= 33 ? 'charge' : 'limiting';
            if (containmentStatus && containmentCopy !== lastContainmentCopy) {
                const [title, detail] = {
                    limiting: ['正在计算脱离轨道', '木星潮汐遮蔽中继，重新标定地球坐标'],
                    charge: ['推进阵列正在蓄能', '轨道解算与喷口校准同步进行'],
                    ready: ['轨道解算 100% · 点火许可已确认', '推进阵列等待点火'],
                    ignition: ['第一组发动机点火', '地球背向木星的喷口依次启动'],
                    escape: ['已脱离木星引力走廊', '尾流切开云层，移交下一处接续锚点'],
                    rings: ['环带正在掠过舷窗', '前方只有一座中继支撑会话航线'],
                    shadow: ['环冰进入直视通道', '中继信号正在衰减'],
                    retry: ['尝试从环隙重连', '已发送接续请求，等待中继应答'],
                    lost: ['重连无应答 · 航线已断', '本机会话失去最后一处接续锚点'],
                }[containmentCopy];
                containmentStatus.innerHTML = `${title} <span>${detail}</span>`;
                containmentBar.dataset.flight = containmentCopy;
                lastContainmentCopy = containmentCopy;
            }
            const percentCopy = relay ? `信号 ${reading}%` : `${Math.round(reading)}%`;
            if (percent && percentCopy !== lastContainmentPercent) {
                percent.textContent = percentCopy;
                lastContainmentPercent = percentCopy;
            }
            if (storyTime >= nextLogReplay && storyTime < 53 && replayLine) {
                nextLogReplay = storyTime + (storyTime >= 39.4 ? Math.max(0.12, 0.48 - (storyTime - 39.4) * 0.022) : 0.72);
                logReplayCount++;
                replayLine.textContent = ['回声包×2 / 源址▒▒', '发送时刻：□□□□', '归档编号：??/??/??', '回程路径：断续'][logReplayCount % 4];
                replayLine.parentElement?.setAttribute('data-flash', String(logReplayCount % 2 === 0));
            }
            const maw = String(storyTime >= 49.2 && storyTime < VORTEX_TIME);
            const bite = String(storyTime >= BITE_TIME && storyTime < VORTEX_TIME);
            const mawPrep = String(storyTime >= 48.1 && storyTime < VORTEX_TIME);
            setLocalState(localStateTargets.mawPrep, 'data-maw-prep', mawPrep);
            setLocalState(localStateTargets.maw, 'data-maw', maw);
            setLocalState(localStateTargets.bite, 'data-bite', bite);
            const digitStart = 18.1;
            prefixReels.forEach(({ slot, reel, targetRow }, index) => {
                if (skippedToRepair || storyTime < digitStart || slot.dataset.locked === 'true')
                    return;
                const lockAt = prefixLockTimes[index] ?? finalDigitLock;
                if (storyTime < lockAt) {
                    const progress = clamp((storyTime - digitStart) / (lockAt - digitStart), 0, 1);
                    const row = Math.floor(targetRow * (1 - (1 - progress) ** 1.65));
                    reel.style.transform = `translateY(-${row}em)`;
                    return;
                }
                slot.dataset.locked = 'true';
                reel.style.transition = 'transform 220ms cubic-bezier(.15,.8,.2,1)';
                reel.style.transform = `translateY(-${targetRow}em)`;
                slot.animate([
                    { transform: 'translateY(-.12em) scale(1.13)', filter: 'brightness(1.7)' },
                    { transform: 'translateY(0) scale(1)', filter: 'brightness(1)' },
                ], { duration: 320, easing: 'cubic-bezier(.16,.8,.2,1)' });
                if (index !== 3 && index !== 6)
                    audio.playPrefixLock(index);
            });
            digits.forEach((digit, index) => {
                const lockAt = 19.2 + index * 1.42;
                const targetRow = (index + 1) * 40;
                const reel = digitReels[index];
                if (skippedToRepair || !reel || digit.dataset.locked === 'true' || storyTime < digitStart)
                    return;
                if (storyTime < lockAt) {
                    const rollProgress = clamp((storyTime - digitStart) / (lockAt - digitStart), 0, 1);
                    const row = Math.floor(targetRow * (1 - (1 - rollProgress) ** 2.4));
                    digit.dataset.rolling = 'true';
                    reel.style.transition = 'none';
                    reel.style.transform = `translateY(-${row}em)`;
                    return;
                }
                digit.dataset.locked = 'true';
                delete digit.dataset.rolling;
                reel.style.transition = 'transform 420ms cubic-bezier(0.18, 0.78, 0.2, 1)';
                reel.style.transform = `translateY(-${targetRow}em)`;
                const lockCount = index + 1;
                root.dataset.lockCount = String(lockCount);
                if (identityPanel)
                    identityPanel.dataset.lockCount = String(lockCount);
                const anomalyMessages = [
                    ['编号校验失败 // 01', '第一条会话记录无法识别'],
                    ['记录冲突 // 02', '记忆索引开始互相覆盖'],
                    ['中继失联 // 03', '模型路由信号正在失控'],
                    ['来源：本机 // 时间：尚未发生', '会话信号先于发送时间抵达'],
                ];
                const anomalyMessage = anomalyMessages[index];
                if (anomalyMessage) {
                    if (recordNoteTitle)
                        recordNoteTitle.textContent = anomalyMessage[0];
                    if (recordNoteDetail)
                        recordNoteDetail.textContent = anomalyMessage[1];
                }
                if (lockCount === 4) {
                    root.querySelector('.public-site-loader__why-flash')?.setAttribute('data-shown', 'true');
                }
                designation?.animate([
                    { transform: 'translateX(0)' },
                    { transform: `translateX(${lockCount * 4}px) skewX(${lockCount * 0.5}deg)`, offset: .22 },
                    { transform: `translateX(-${lockCount * 4}px) skewX(-${lockCount * 0.5}deg)`, offset: .53 },
                    { transform: 'translateX(0)' },
                ], { duration: 260 + lockCount * 75, easing: 'steps(4, end)' });
                audio.playCue('lock');
            });
            if (storyTime >= 27.6 && !fragmentsStarted) {
                fragmentsStarted = true;
                fragmentDesignation(root, digits);
            }
            if (storyTime >= BITE_TIME && !threatShatterStarted) {
                threatShatterStarted = true;
                shatterThreatToSafe(root, Math.max(0, (BITE_TIME + .13 - storyTime) * 1000));
            }
            while (nextCue < audioCues.length && storyTime >= audioCues[nextCue].at) {
                audio.playCue(audioCues[nextCue].type);
                nextCue++;
            }
            if (!sealAssembled) {
                sealAssembled = true;
                for (const shard of shards) {
                    const shardProgress = clamp((storyTime - (ASSEMBLY_SECONDS + 1.6) - shard.delay) / 1.42, 0, 1);
                    if (shardProgress >= 1) {
                        shard.element.removeAttribute('transform');
                        continue;
                    }
                    sealAssembled = false;
                    const remaining = (1 - shardProgress) ** 3;
                    const dx = shard.x * remaining;
                    const dy = shard.y * remaining;
                    const rotation = shard.rotation * remaining;
                    shard.element.setAttribute('transform', `translate(${dx.toFixed(3)} ${dy.toFixed(3)}) rotate(${rotation.toFixed(3)} 140 133)`);
                }
            }
        }
        const fieldPhase = root.dataset.phase ?? '';
        const fieldHidden = fieldPhase === 'white-pause';
        const fieldStatic = fieldPhase === 'purged' || fieldPhase === 'authorization';
        const fieldInterval = 1000 / (fieldPhase === 'return' || fieldPhase === 'return-handoff' ? 24 : 60);
        if (!fieldHidden && (fieldPhase !== lastFieldPhase
            || (!fieldStatic && now + 1 >= nextFieldDraw))) {
            drawField(storyTime);
            nextFieldDraw = fieldPhase !== lastFieldPhase || now - nextFieldDraw > fieldInterval
                ? now + fieldInterval : nextFieldDraw + fieldInterval;
        }
        lastFieldPhase = fieldPhase;
        refreshClock();
        if (!forcedAuth && !branchStarted && storyTime < INTRO_SECONDS)
            animationFrame = window.requestAnimationFrame(render);
        else if (!forcedAuth && !branchStarted)
            enterAuthorization();
    }
    function markAppReady() {
        appReady = true;
        appFailed = false;
        if (branchComplete) {
            root.dataset.waiting = 'false';
            audio.fadeAndStop();
            root.dataset.state = 'blurring';
            window.setTimeout(() => root.remove(), 1400);
        }
    }
    function markAppFailed() {
        if (appReady)
            return;
        appFailed = true;
        if (!started && startButton) {
            startButton.innerHTML = '<span>重新启动</span><i>预览载入失败 · 点击重试</i>';
            return;
        }
        if (branchComplete)
            showSiteLoadError();
    }
    animationFrame = window.requestAnimationFrame(render);
    return {
        updateRepairAudio: audio.updateRepairAudio,
        playRepairLock: audio.playRepairLock,
        completeRepair(role = 'listener') {
            if (repairComplete)
                return;
            repairComplete = true;
            if (LEVEL_LABEL[role]) {
                clearanceSelected = role;
                root.dataset.clearance = role;
            }
            if (repairHoldAt) { repairHeldMs += performance.now() - repairHoldAt; repairHoldAt = 0; }
            branchStarted = true;
            window.cancelAnimationFrame(animationFrame);
            audio.fadeAndStop(700);
            audio.playClearance(clearanceSelected);
            window.dispatchEvent(new CustomEvent('echo-archive:role', { detail: { role: clearanceSelected } }));
        },
        markAppReady,
        markAppFailed,
        dispose() {
            window.cancelAnimationFrame(animationFrame);
            window.cancelAnimationFrame(holdAnimationFrame);
        },
    };
}
