// 干燥腔这一刻：线上有没有电、管里有没有气。返回的样子和 hw.js 的 nowOf 一样，接线图、三维、管路图照样用
export const CO2 = '#5f7fd0';
export function nowDry(r) {
  const live = !!r.I.X_PWR, x = r.x, soft = (t) => (t in r.I ? r.I[t] : r.O[t]), val = (t) => (t === 'X_SAF' ? live : (r.O[t] !== undefined && t[0] === 'A') ? r.O[t] : soft(t)), coil = (t) => !!val(t) && live, f = (v, n = 1) => (+v).toFixed(n), pos = (v, a, b) => (v > .97 ? a : v < .03 ? b : '正在动');
  const q = { r, live, src: !!r.I.X_AIR, air: live && !!r.I.X_AIR, gas: true, val, coil };
  q.state = (d) => {
    switch (d.id) {
      case 'tray': return [pos(x.door, '推到底，门关着', '退在外面') + (q.air ? '' : '，锁住了'), x.door > .97 ? 1 : 0];
      case 'pin': return [pos(x.pin, '插着', '拔出来了') + (q.air ? '' : '，锁住了'), x.pin > .97 ? 1 : 0];
      case 'waf': return val('X_WET') ? ['片子在', 1] : ['没有片子', 0];
      case 'pump': return x.pump > .5 ? ['在转', 1] : ['停着', 0];
      case 'low': case 'side': case 'ex': return x[d.id] > .5 ? ['开着', 1] : [coil(d.tags[0]) && !q.air ? '线圈有电，没有气，关着' : '关着', 0];
      case 'sv': return x.sv > .5 ? ['开着，慢放', 1] : ['关住了', 0];
      case 'vin': return [`开 ${f(x.zin * 100, 0)}%`, x.zin > .01 ? 1 : 0]; case 'bp': return [`开 ${f(x.zbp * 100, 0)}%`, x.zbp > .01 ? 1 : 0];
      case 'relief': return x.relief ? ['顶开了', 1] : ['关着', 0]; case 'heat': return x.heat ? ['在加热', 1] : ['停着', 0];
      case 'fan': return coil('Y_FAN') || !live ? ['高速', 1] : ['低速', 0]; case 'fin': return [`${f(val('F_IN'), 2)} kg/min`, val('F_IN') > .01 ? 1 : 0];
      case 'pa': case 'pb': return [`${f(val(d.tags[0]))} MPa`, 1]; case 'ta': case 'tb': case 'tw': return [`${f(val(d.tags[0]))} ℃`, 1];
      default: return val(d.tags[0]) ? ['正常', 1] : [{ psu: '没电', air: '气压不够', gas: '浓度太高' }[d.id], 0];
    }
  };
  // 管子：进气有流量才亮；排气要阀开着、腔里有压力
  q.flows = () => { const o = {}, p = x.p > .12; if (x.fin > 1e-4) { o.feed = CO2; if (x.low > .05 && x.side < .95) o.low = CO2; if (x.side > .05) o.side = CO2; } if (p && x.ex > .05 && x.zbp > .005) o.ex = CO2; if (p && x.sv > .05) o.sv = CO2; if (p && (o.ex || o.sv)) o.out = CO2; if (x.relief) o.relief = CO2; return o; };
  return q;
}
