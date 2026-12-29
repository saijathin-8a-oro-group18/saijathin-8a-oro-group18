import * as THREE from 'three';
import type { ArenaProfile } from './types';

function configureColorTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-gloss 90s comic-book inked muscle texture for torso & limbs.
 * Paints deep glossy black anatomical shading lines & highlights directly onto the suit color.
 */
export function createComicSuitTexture(
  baseColorHex: number,
  variant: 'torso' | 'limb',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseColorHex);
  const bright = baseColor.clone().offsetHSL(0, 0.06, 0.1).getStyle();
  const base = baseColor.getStyle();
  const dark = baseColor.clone().multiplyScalar(0.32).getStyle();

  // Smooth base fill
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, bright);
  bg.addColorStop(0.55, base);
  bg.addColorStop(1, dark);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  if (variant === 'torso') {
    // Bold comic-ink shading around chest, pectorals, obliques & 6-pack abs
    ctx.fillStyle = '#07090f';

    // Deep under-pec shadow arcs
    ctx.beginPath();
    ctx.moveTo(size * 0.12, size * 0.34);
    ctx.quadraticCurveTo(size * 0.28, size * 0.44, size * 0.48, size * 0.36);
    ctx.lineTo(size * 0.48, size * 0.42);
    ctx.quadraticCurveTo(size * 0.28, size * 0.5, size * 0.12, size * 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(size * 0.88, size * 0.34);
    ctx.quadraticCurveTo(size * 0.72, size * 0.44, size * 0.52, size * 0.36);
    ctx.lineTo(size * 0.52, size * 0.42);
    ctx.quadraticCurveTo(size * 0.72, size * 0.5, size * 0.88, size * 0.4);
    ctx.closePath();
    ctx.fill();

    // Sternum groove & vertical ab midline
    ctx.fillRect(size * 0.482, size * 0.14, size * 0.036, size * 0.78);

    // Side rib / lat inked wedge shadows
    for (const side of [0, 1]) {
      ctx.beginPath();
      const xEdge = side === 0 ? 0 : size;
      const dir = side === 0 ? 1 : -1;
      ctx.moveTo(xEdge, size * 0.28);
      ctx.lineTo(xEdge + dir * size * 0.22, size * 0.38);
      ctx.lineTo(xEdge + dir * size * 0.15, size * 0.96);
      ctx.lineTo(xEdge, size * 0.96);
      ctx.closePath();
      ctx.fill();

      // Rib slash hash marks
      for (let r = 0; r < 3; r++) {
        const y = size * (0.48 + r * 0.11);
        ctx.beginPath();
        ctx.moveTo(xEdge + dir * size * 0.14, y);
        ctx.lineTo(xEdge + dir * size * 0.28, y + size * 0.03);
        ctx.lineTo(xEdge + dir * size * 0.14, y + size * 0.055);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 6-pack horizontal inked lines
    for (let row = 0; row < 3; row++) {
      const y = size * (0.5 + row * 0.13);
      ctx.beginPath();
      ctx.roundRect(size * 0.29, y, size * 0.17, size * 0.035, 8);
      ctx.roundRect(size * 0.54, y, size * 0.17, size * 0.035, 8);
      ctx.fill();
    }

    // Crisp comic specular highlights on pecs & abs
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(size * 0.31, size * 0.28, size * 0.1, size * 0.035, -0.2, 0, Math.PI * 2);
    ctx.ellipse(size * 0.69, size * 0.28, size * 0.1, size * 0.035, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Limb bold graphic comic shading slashes (iconic glossy black wedges on biceps/thighs!)
    ctx.fillStyle = '#07090f';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(size * 0.38, 0);
    ctx.lineTo(size * 0.16, size * 0.72);
    ctx.lineTo(size * 0.3, size);
    ctx.lineTo(0, size);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(size * 0.68, 0);
    ctx.lineTo(size * 0.9, 0);
    ctx.lineTo(size * 0.76, size * 0.45);
    ctx.lineTo(size * 0.58, size * 0.85);
    ctx.lineTo(size * 0.68, size);
    ctx.lineTo(size, size);
    ctx.lineTo(size, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle muscle streak highlight
    ctx.fillStyle = 'rgba(255,255,255,0.26)';
    ctx.beginPath();
    ctx.ellipse(size * 0.46, size * 0.38, size * 0.055, size * 0.28, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return configureColorTexture(tex, maxAnisotropy);
}

/**
 * Clean, smooth matte dark charcoal studio floor matching the reference image.
 */
export function createArenaFloorTexture(
  arena: ArenaProfile,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Soft studio spotlight radial falloff into dark seamless charcoal
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
  grad.addColorStop(0, arena.floorPrimaryHex);
  grad.addColorStop(0.55, arena.floorSecondaryHex);
  grad.addColorStop(1, '#121215');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle fine studio paper/concrete micro-grain
  ctx.fillStyle = 'rgba(255,255,255,0.018)';
  for (let i = 0; i < 3200; i++) {
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Minimalist crisp fighting boundary ring (clean, uncrowded)
  const accentStr = '#' + arena.ringAccentHex.toString(16).padStart(6, '0');
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 385, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accentStr;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 315, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Quiet center line marker
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 315);
  ctx.lineTo(cx, cy + 315);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  return configureColorTexture(tex, maxAnisotropy);
}

/**
 * Seamless matte charcoal studio cyclorama sky/wall gradient matching the reference backdrop.
 */
export function createSkyGradientTexture(arena: ArenaProfile): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, arena.skyTopHex);
  grad.addColorStop(0.52, '#3a3a3d');
  grad.addColorStop(0.76, arena.skyBottomHex);
  grad.addColorStop(1, '#111113');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,245,200,0.75)');
  grad.addColorStop(0.65, 'rgba(255,180,80,0.22)');
  grad.addColorStop(1, 'rgba(255,120,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
