// 「拆」：两套动力各分成哪些零件、拆开时往哪走、点了说什么。
// 混动的分组、说明和走向来自 spec_ehev.json；燃油版的写在这里。走向 = [向右, 向车头, 向上, 从几成开始走]，前三个是 mm。
export const TAKE_CVT = [
  { id: 'block', cn: '缸体和油底壳', re: /^Eng_Block$/, ex: [420, 420, -60, .3], desc: '四个缸孔铸在一整块铝里，下面的油底壳存机油。活塞在缸孔里上下跑，曲轴躺在它的底部。' },
  { id: 'head', cn: '缸盖和气门室盖', re: /^Eng_Head$/, ex: [420, 0, 560, .2], desc: '盖在缸孔上面，进气道、排气道和火花塞都在它里面。上面四个小盒子是点火线圈。' },
  { id: 'valve', cn: '凸轮轴、气门和正时链', re: /^Eng_(Cam|Valve|Chain)/, ex: [420, 0, 400, .28], desc: '曲轴用链条带着两根凸轮轴转，转速正好是曲轴的一半。凸轮轴上的桃形凸起按时把气门顶开：一根管进气，一根管排气。' },
  { id: 'piston', cn: '活塞和连杆', re: /^Eng_(Piston|Rod)/, ex: [420, 0, 210, .4], desc: '油气在活塞上面烧，把活塞往下推。连杆把上下运动变成曲轴的转动。四个缸轮流来，点火顺序 1-3-4-2。' },
  { id: 'crank', cn: '曲轴', re: /^Eng_Crank$/, ex: [420, 0, -60, .42], desc: '四个活塞的力都落到它身上，从左端送给变矩器。' },
  { id: 'intake', cn: '进气歧管和节气门', re: /^Eng_Intake$/, ex: [420, 620, 240, .16], desc: '把空气分给四个缸。节气门是进口处的一片圆板，开多大决定进多少气。' },
  { id: 'exhaust', cn: '排气歧管', re: /^Eng_Exhaust$/, ex: [420, -420, 120, .16], desc: '四个缸的废气在这里汇到一根管子里，往车尾走。' },
  { id: 'acc', cn: '发动机附件', re: /^Eng_Acc$/, ex: [760, 0, 0, .1], desc: '发电机、空调压缩机这些，由曲轴右端的皮带轮带着转。' },
  { id: 'case', cn: '变速箱壳体', re: /^Cvt_Case$/, ex: [-1000, 0, 0, .06], desc: '变矩器、锥轮、钢带和差速器都装在里面，泡着变速箱油。' },
  { id: 'tc', cn: '变矩器', re: /^Cvt_(Impeller|Turbine)$/, ex: [80, 0, 0, .24], desc: '外壳和泵轮跟着发动机转，把油甩向里面的涡轮，涡轮再带动后面的变速箱。中间只隔着油，所以踩着刹车停车时发动机不会熄火；起步时它还能把扭矩放大约两倍。' },
  { id: 'fwd', cn: '前进 / 倒挡切换机构', re: /^Cvt_FwdRev$/, ex: [-70, 0, 0, .28], desc: '一组行星齿轮加离合器。D 挡直通；R 挡把转向反过来；N 和 P 挡把两边断开。' },
  { id: 'pri', cn: '主动轮（两片锥盘）', re: /^Cvt_Pri/, ex: [-330, 0, 0, .3], sub: { Cvt_PriFixed: 90, Cvt_PriMove: -90 }, desc: '一片固定、一片能左右移。两片夹紧，钢带就被挤到大半径上；两片松开，钢带落到小半径上。' },
  { id: 'belt', cn: '钢带', re: /^Cvt_Belt$/, ex: [-330, 0, 0, .3], desc: '几百片薄钢片穿在钢环上。它的长度不变，所以主动轮这头半径变大，从动轮那头就得变小，速比就这样连续地变，没有台阶。' },
  { id: 'sec', cn: '从动轮（两片锥盘）', re: /^Cvt_Sec/, ex: [-330, 0, 0, .3], sub: { Cvt_SecFixed: -90, Cvt_SecMove: 90 }, desc: '和主动轮反着来：那边夹紧，这边让开。它的转动经过后面两级齿轮送到车轮。' },
  { id: 'gear', cn: '输出齿轮和中间轴', re: /^Cvt_(OutGear|Idler)$/, ex: [-40, -260, 120, .36], desc: '两级减速齿轮。转速一级一级降下来，扭矩一级一级变大。' },
  { id: 'diff', cn: '差速器和大齿圈', re: /^Cvt_Diff$/, ex: [-60, -330, -160, .36], desc: '最后一级减速，再把动力分给左右两个前轮。转弯时外侧车轮要多走一点，它让两边可以转得不一样快。' },
  { id: 'shaft', cn: '半轴', re: /^Drv_Shaft/, ex: [0, -200, -260, .3], desc: '从差速器通到左右前轮的两根轴，两头有能弯的万向节，车轮上下跳也不断开。' },
  { id: 'mount', cn: '悬置', re: /^PT_Mounts$/, ex: [0, 0, -260, .3], desc: '把发动机和变速箱挂在车身上的橡胶垫，吃掉抖动。' },
  { id: 'air', cn: '空滤、进气管和电瓶', re: /^Bay_Intake$/, ex: [-450, 200, 760, .06], desc: '空气先过滤网再进发动机。旁边的电瓶给起动机和车灯供电。' },
];
/** 两套动力共用、长在车上的件。body = 属于车身，只有看整车时才出来 */
export const TAKE_CAR = [
  { id: 'cool', cn: '水箱和风扇', re: /^Bay_(Cooling|Fan)$/, ex: [0, 700, 0, .04], desc: '汽油的热有一大半推不了车。冷却液把热带到这里，被迎面的风吹走。', body: 1 },
  { id: 'exh', cn: '排气管和消声器', re: /^Exh_Pipe$/, ex: [0, 0, -480, .15], desc: '把废气送到车尾，中间的罐子把噪声压下去。', body: 1 },
  { id: 'tank', cn: '油箱', re: /^Fuel_Tank$/, ex: [0, 0, -480, .15], desc: '在后排座椅下面，细油管沿地板下面走到发动机。', body: 1 },
  { id: 'wheel', cn: '车轮和制动', re: /^(Wheel|Brake)_/, ex: [380, 0, 0, .1], side: 1, desc: '前轮推车，后轮跟着滚。轮子里面是制动盘和卡钳。', body: 1 },
];
export const EX_BODY = { shell: [0, 0, 1500, 0], frame: [0, 0, 950, .04], trim: [0, 0, 1250, .04], cabin: [0, 0, 650, .08], chassis: [0, 0, -260, .2] };
/** 混动的件在哪一章讲 */
export const CHAPTER = { eng_block: 'engmap', eng_head: 'engmap', valvetrain: 'engmap', intake: 'engmap', exhaust: 'engmap', crank: 'engmap', piston: 'engmap',
  input: 'ecvt', clutch: 'ecvt', edrive: 'ecvt', gen_rotor: 'ecvt', gen_stator: 'ecvt', mot_rotor: 'ecvt', mot_stator: 'ecvt', counter: 'ecvt', diff: 'ecvt', case: 'ecvt',
  pcu: 'modes', hv: 'modes', ipu: 'buffer' };
/** 电机和逆变器的件，在电机十章的哪一章讲得更细 */
export const EV_CHAPTER = { mot_stator: ['field', '绕组怎么转出磁场'], mot_rotor: ['torque', '扭矩怎么调'], pcu: ['inverter', '六个开关怎么拼出交流'] };
/** 反过来：讲完这一章，去精细台架上看哪个件、放在哪种工况 */
export const CH_TAKE = { modes: ['mot_rotor', 'hyb', '两台电机'], ecvt: ['clutch', 'direct', '直连离合器'], engmap: ['piston', 'hyb', '活塞和连杆'], highway: ['edrive', 'direct', '直驱齿轮'], buffer: ['ipu', 'regen', '动力电池'], drive: ['clutch', 'direct', '直连离合器'] };
/** 开车时现在走的是哪条路 → 拆开看哪个件 */
export const MODE_TAKE = { EV: ['mot_rotor', 'ev', '驱动电机'], HYB: ['gen_rotor', 'hyb', '发电机'], SYNC: ['clutch', 'hyb', '离合器'], ENG: ['clutch', 'direct', '离合器'], REGEN: ['mot_rotor', 'regen', '驱动电机'], EBRK: ['mot_rotor', 'regen', '驱动电机'] };
/** 台架上的六种工况。cmd 交给「学」那套能量模型算转速和功率，force = 指定走哪条路 */
export const CONDS = [
  { id: 'idle', cn: '停着', v: 0, text: '车停着，发动机熄火，两台电机都不转。' },
  { id: 'ev', cn: '纯电', v: 25, force: 'EV', cmd: { pedal: .12 }, text: '电池的直流电在 PCU 里变成三相交流，驱动电机推车。发动机熄火，活塞一动不动。' },
  { id: 'hyb', cn: '混动', v: 45, force: 'HYB', cmd: { pedal: .3 }, text: '发动机只管带着发电机发电，电再送给驱动电机推车。离合器是松开的。' },
  { id: 'boost', cn: '全力加速', v: 75, force: 'HYB', cmd: { pedal: 1 }, text: '发电机和电池一起往驱动电机里送电。推车的仍然只有驱动电机。' },
  { id: 'direct', cn: '直驱', v: 96, force: 'ENG', cmd: { cruise: 96 }, text: '离合器压紧，发动机经一对齿轮直接推车。驱动电机还跟着车轮转，只是不出力。' },
  { id: 'regen', cn: '回收', v: 56, force: 'REGEN', cmd: { brake: .15 }, text: '车轮反过来拖着驱动电机转，发出来的电存回电池。' },
];

/** 这套动力的零件清单：[{ id, cn, desc, ex, names: [物体名], sub, side, body }] */
export function partList(pt, names, specE) {
  // 空滤和电瓶往左上走：按 spec 里的方向会挡在镜头和发动机之间
  const pick = (d) => ({ ...d, names: names.filter((n) => d.re.test(n)) });
  const own = pt === 'cvt' ? TAKE_CVT.map(pick)
    : Object.entries(specE.groups).filter(([g]) => specE.explode[g]).map(([g, v]) => ({ id: g, cn: v.cn, desc: v.desc, ex: g === 'bay' ? [-750, 150, 620, .06] : specE.explode[g], names: names.filter((n) => specE.objects[n] === g && !n.startsWith('H_Burn')) }));
  return [...own, ...TAKE_CAR.map(pick)].filter((p) => p.names.length);
}
