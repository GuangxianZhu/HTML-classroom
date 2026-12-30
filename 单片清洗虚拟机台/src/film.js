// 液膜公式：薄膜有多厚、换一遍要多久。理想流程（core.js）、虚拟设备（plant/）和曲线图共用
const nu = (P, med) => (med === 'ipa' ? P['ipa.nu'].v : P['water.nu'].v) * 1e-6;
export const omega = (rpm) => rpm * 2 * Math.PI / 60;
export const area = (P) => Math.PI * (P['wafer.d'].v / 2000) ** 2;

// 液体一直流时的液膜厚度（米）：离心力往外拉 = 黏性往回拖。r 是离中心的距离（米）
export function filmAt(P, med, rpm, lpm, r) {
  return Math.cbrt(3 * nu(P, med) * (lpm / 60000) / (2 * Math.PI * r * r * omega(rpm) ** 2));
}
// 整片液膜的体积（mL）= 上式在整片上积分
export function filmVol(P, med, rpm, lpm) {
  if (!rpm || !lpm) return 0;
  const R = P['wafer.d'].v / 2000, C = Math.cbrt(3 * nu(P, med) * (lpm / 60000) / (2 * Math.PI * omega(rpm) ** 2));
  return 2 * Math.PI * C * 0.75 * R ** (4 / 3) * 1e6;
}
// 停液之后液膜变薄（米）：h0 是停的那一刻的厚度
export function thin(P, med, rpm, h0, t) {
  return h0 / Math.sqrt(1 + 4 * omega(rpm) ** 2 * h0 * h0 * t / (3 * nu(P, med)));
}
// 换一遍液膜要几秒；剩下 pct% 要几秒
export const swap = (P, med, rpm, lpm) => filmVol(P, med, rpm, lpm) / (lpm / 60 * 1000);
export const cleanTime = (P, med, rpm, lpm, pct) => swap(P, med, rpm, lpm) * Math.log(100 / pct);
