// 打开过的页面断网也能再打开。每个文件单独记版本，更新一个只重新下一个
const C = 'classroom-offline', V = {"01-单片式旋转清洗.html": "4019184a06", "48-单片清洗虚拟机台.html": "b86025ad1f", "02-热磷酸槽补水控温.html": "19d27cae39", "03-双槽控制设计入门.html": "ae537a20e4", "04-干法刻蚀机.html": "afc469fcfc", "05-半导体湿法设备的泵.html": "bd48cffd03", "06-湿法设备流量计.html": "57b8bf5474", "07-超声波流量计参数实验室.html": "ebfa08d02a", "08-湿法浓度计原理.html": "96ee2f8f81", "09-湿法温调器原理.html": "a4afa064de", "10-液体调压阀.html": "9013e4c2fb", "11-气体调压阀.html": "6a68bc3e19", "12-无尘室空气过滤.html": "07a0efc6b8", "13-汽车模拟器.html": "cce9db83e3", "16-软件定义汽车.html": "367e0f25ff", "18-踏板摩托车动力系统.html": "876305e4e3", "20-电流怎么转动磁场.html": "68f195175c", "21-陀飞轮机械表.html": "eabe19e3ec", "22-圆甲变形机器人.html": "a36f295f92", "23-车钻铣三合一机床.html": "fc949826d0", "24-行星锥盘无级变速器.html": "eca131ef55", "25-立体车库原理.html": "68a5634377", "26-数字工厂.html": "8400841042", "27-现代建筑工地.html": "43f9f0156e", "28-无转盘微波炉.html": "d477865d91", "29-MechLab.html": "6c9de57220", "39-谐波减速器.html": "338861f619", "40-数控机床原理.html": "8dbffc26fa", "43-梁怎么放到柱子上.html": "662d7ecc7a", "44-安检机.html": "51a7cbae51", "45-蒸汽机.html": "4075390284", "46-USB-C转Lightning转接头.html": "89252e7c09", "47-真空感应熔炼炉.html": "232796cb1a", "30-HBM芯片制造.html": "a813911419", "31-H200显卡拆解.html": "383ab0fb37", "42-AI服务器爆炸图.html": "a66613c600", "41-EUV光刻机拆解.html": "3f7db643e9", "32-4位CPU互动教学.html": "e32bec53d5", "33-GPIO引脚实验台.html": "4fdeba62d5", "34-一条指令到手指.html": "f1b3470f08", "35-按D到闪现.html": "7fc7468dd0", "36-电梯调度算法.html": "ae79d4ac3e", "37-机器听谁的.html": "3c55cdba58", "38-力学课.html": "1e31216cfa", "A-上海迪士尼3D地图.html": "6f885b78e9", "B-从图纸到17张表.html": "a35c5ebbf1", "C-别墅网页看房.html": "f9200818c0", "49-薄荷茶.html": "1a0502534a"};
const SHELL = ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(async c => {
  await c.add('./');
  await Promise.all(SHELL.map(f => c.add(f).catch(() => {})));
}).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.open(C).then(async c => {
  for (const r of await c.keys()) {
    const u = new URL(r.url), n = decodeURIComponent(u.pathname.split('/').pop());
    if (n && !SHELL.includes(n) && u.search !== '?v=' + V[n]) await c.delete(r);
  }
}).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), dir = new URL('./', location).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.search || !u.pathname.startsWith(dir)) return;
  const n = decodeURIComponent(u.pathname.slice(dir.length));
  if (n === '' || n === 'index.html') {         // 目录页：有网拿最新的，没网用存下来的
    e.respondWith(caches.open(C).then(c => fetch(e.request).then(r => {
      if (r.ok) e.waitUntil(c.put('./', r.clone()));
      return r;
    }).catch(() => c.match('./'))));
  } else if (SHELL.includes(n)) {
    e.respondWith(caches.open(C).then(c => fetch(e.request).then(r => {
      if (r.ok) e.waitUntil(c.put(n, r.clone()));
      return r;
    }).catch(() => c.match(n))));
  } else if (V[n]) {
    const key = encodeURIComponent(n) + '?v=' + V[n];
    e.respondWith(caches.open(C).then(async c => await c.match(key) || fetch(key).then(r => {
      if (r.ok) e.waitUntil(c.put(key, r.clone()));
      return r;
    })));
  }
});
