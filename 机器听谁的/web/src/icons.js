// 还没写完的章节用的小图：同一套线宽，画那台机器本身
const w = s => `<svg viewBox="0 0 96 64" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>`, f = 'fill="currentColor" stroke="none"';
export const ICON = {
  1: w(`<path d="M6 46h84M12 46V34l12-4 10-14h26l12 14 14 4v12"/><circle cx="26" cy="47" r="7"/><circle cx="72" cy="47" r="7"/><circle cx="42" cy="29" r="7" ${f} opacity=".35"/><path d="M36 18l-3 12"/>`),
  2: w(`<path d="M10 40h22M64 40h22M32 28v24l32-24v24zM48 40V20M38 20h20"/><circle cx="80" cy="16" r="6" ${f}/>`),
  3: w(`<path d="M6 40c18-10 44-14 66-14 10 0 18 3 18 6s-8 5-18 5H40L24 52h-8l8-14-10-1-6 6"/><path d="M52 28l-10-14h7l16 13M70 36l6 10"/>`),
  4: w(`<path d="M8 44V32l12-4 11-12h26l12 12 18 4v12"/><circle cx="25" cy="46" r="7"/><circle cx="71" cy="46" r="7"/><path d="M50 20l-7 11h9l-6 11"/>`),
  6: w(`<circle cx="46" cy="32" r="22"/><path d="M46 18v14l11 7M74 10l12 8M78 32h10M74 54l12-8"/>`),
  7: w(`<path d="M48 58V10M48 14L24 34M48 14l24 20M36 50l-12-16M60 50l12-16M34 50h28"/><circle cx="22" cy="36" r="7" ${f}/><circle cx="74" cy="36" r="7" ${f}/>`),
  9: w(`<path d="M4 50h36M56 50h36M8 22h28v22H8zM60 22h28v22H60zM36 38h7M53 38h7"/><circle cx="15" cy="49" r="4"/><circle cx="29" cy="49" r="4"/><circle cx="67" cy="49" r="4"/><circle cx="81" cy="49" r="4"/><path d="M45 28l6 6M51 28l-6 6"/>`),
  10: w(`<path d="M12 56V34a16 16 0 0132 0v22M52 56l5-34h18l5 34M6 56h84"/><path d="M60 14c0-6 8-4 8-10M22 44c0-5 6-5 6-10M30 48c0-5 6-5 6-10"/>`),
  11: w(`<path d="M8 20l30 10M34 22l6 9-10 4M88 44L58 34M62 42l-6-9 10-4"/><path d="M48 8v10M48 46v10M42 14l6-6 6 6M42 50l6 6 6-6"/>`),
  12: w(`<path d="M20 58l8-48 8 48M16 24h24M14 38h28M60 58l8-48 8 48M56 24h24M54 38h28M40 24c6 6 10 6 16 0"/>`),
  13: w(`<path d="M38 24h20v18H38zM38 33H10V22h20M58 33h28V44H66M48 24v-8"/><circle cx="48" cy="12" r="4"/>`),
};
