// 三只柜子之间的线：发的一头给电，收的一头只看得见“有电 / 没电”，自己再翻译成意思。线断了，收的一头永远是没电。
// 反着发（inv）：意思成立时没电。plain 是另一种写法：全部“成立才有电”，用来对比
export function makeWires(sigs, plain = false) {
  const broken = new Set(), inv = (s) => !!s.inv && !plain;
  return {
    cut: (w) => broken.add(w),                                              // w 写成 “信号:收的柜子”
    // say 发的一头想说什么（只写自己要发的）；pwr 发的柜子有没有输出电。返回 { 柜子: { 信号: 收到的意思 } }
    pass(say, pwr) { const got = { wet: {}, rob: {}, dry: {} }; for (const s of sigs) if (s.tag in say) for (const c of s.to) { const lit = pwr && !broken.has(`${s.tag}:${c}`) && (inv(s) ? !say[s.tag] : !!say[s.tag]); got[c][s.tag] = inv(s) ? !lit : lit; } return got; },
  };
}
export const wiresOf = (sigs) => sigs.flatMap((s) => s.to.map((c) => ({ w: `${s.tag}:${c}`, tag: s.tag, to: c, inv: !!s.inv, name: s.name, short: s.short })));
