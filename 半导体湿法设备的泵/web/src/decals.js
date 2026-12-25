// 铭牌、屏幕、表盘上的字：Blender 里只留一张带贴图坐标的薄片（材质名 Decal_xxx），字在这里画。
// 都是教学示意，不对应任何厂家和型号。
import * as THREE from 'three';

const SANS = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
const MONO = '"IBM Plex Mono",Consolas,monospace';

function plate(title, rows) {
  return (g, w, h) => {
    g.fillStyle = '#d5dade'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a3442'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#1f5f96'; g.fillRect(12, 12, w - 24, h * .27);
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.font = `700 ${h * .15}px ${SANS}`; g.fillText(title, 30, 12 + h * .14);
    g.font = `500 ${h * .078}px ${SANS}`; g.textAlign = 'right'; g.fillText('教学示意', w - 28, 12 + h * .14);
    const y0 = 12 + h * .27, dy = (h - 24 - h * .27) / rows.length;
    rows.forEach(([k, v], i) => {
      const y = y0 + dy * (i + .5);
      if (i) { g.fillStyle = '#8a949e'; g.fillRect(12, y0 + dy * i, w - 24, 2); }
      g.fillStyle = '#26313d'; g.font = `600 ${dy * .5}px ${SANS}`;
      g.textAlign = 'left'; g.fillText(k, 30, y);
      g.textAlign = 'right'; g.fillText(v, w - 30, y);
    });
  };
}

function lcd(rows) {
  return (g, w, h, data) => {
    g.fillStyle = '#0c2a22'; g.fillRect(0, 0, w, h);
    g.textBaseline = 'middle';
    const list = rows(data || {}), dy = h / list.length;
    list.forEach(([k, v], i) => {
      const y = dy * (i + .5);
      g.fillStyle = '#4fd18b'; g.textAlign = 'left'; g.font = `500 ${dy * .42}px ${SANS}`; g.fillText(k, 22, y);
      g.textAlign = 'right'; g.font = `700 ${dy * .62}px ${MONO}`; g.fillText(v, w - 22, y);
    });
  };
}

function dial(g, w, h) {
  const c = w / 2, r = w * .47;
  g.fillStyle = '#1a2027'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#eef1f3'; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill();
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * (.75 + 1.5 * i / 20), l = i % 5 ? .1 : .19;
    g.strokeStyle = '#1b2430'; g.lineWidth = i % 5 ? 3 : 6;
    g.beginPath(); g.moveTo(c + Math.cos(a) * r * .92, c + Math.sin(a) * r * .92);
    g.lineTo(c + Math.cos(a) * r * (.92 - l), c + Math.sin(a) * r * (.92 - l)); g.stroke();
  }
  g.fillStyle = '#1b2430'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${w * .12}px ${SANS}`; g.fillText('MPa', c, c + r * .55);
  const a = Math.PI * (.75 + 1.5 * .4);
  g.strokeStyle = '#d9483b'; g.lineWidth = 8; g.beginPath(); g.moveTo(c - Math.cos(a) * r * .2, c - Math.sin(a) * r * .2);
  g.lineTo(c + Math.cos(a) * r * .72, c + Math.sin(a) * r * .72); g.stroke();
  g.fillStyle = '#1b2430'; g.beginPath(); g.arc(c, c, w * .05, 0, 7); g.fill();
}

// 名字 → [画布宽, 高, 画法, 是不是会发光的屏幕]
const DEFS = {
  p1: [512, 228, plate('磁力泵', [['电机转速', '2900 转/分'], ['联轴', '8 极磁铁'], ['轴封', '没有']])],
  p2: [512, 335, plate('磁悬浮泵', [['转子', '悬在液体里'], ['转速', '4000 转/分'], ['轴承', '没有']])],
  p3: [512, 304, plate('波纹管泵', [['驱动', '压缩空气'], ['接液', 'PTFE'], ['拉杆', '左右各 8 根']])],
  p4: [512, 299, plate('气动隔膜泵', [['驱动', '压缩空气'], ['隔膜', 'PTFE × 2'], ['接电', '不用']])],
  p5: [512, 288, plate('电磁计量泵', [['每下最多', '3.5 mL'], ['泵头', 'PVDF'], ['隔膜', 'PTFE']])],
  lcd2: [512, 197, lcd(() => [['转速', '4000'], ['转子位置', 'OK']]), true],
  lcd5: [512, 188, lcd((d) => [['次/分', String(d.spm ?? 36)], ['行程', `${d.stroke ?? 100}%`]]), true],
  gauge: [256, 256, dial],
};

export function makeDecal(key) {
  const [w, h, draw, glow] = DEFS[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
  const redraw = (data) => { draw(g, w, h, data); t.needsUpdate = true; };
  redraw();
  return { map: t, glow: !!glow, redraw };
}
