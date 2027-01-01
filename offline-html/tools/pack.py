#!/usr/bin/env python3
"""把仓库里的演示网页打成一个项目一个文件的离线版，只重打改过的。

用法：python3 offline-html/tools/pack.py            打包改过的，更新目录页
      python3 offline-html/tools/pack.py --catalog  只重新生成目录页和 sw.js
      python3 offline-html/tools/pack.py --check    只检查有没有漏打的，不写文件
      python3 offline-html/tools/pack.py --all      全部重打
"""
import argparse, base64, glob, gzip, hashlib, html, json, os, pickle, re, sys, tempfile, zlib
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import codec

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
ROOT = os.path.dirname(OUT)
STATE = os.path.join(HERE, 'state.json')
CACHE = os.path.join(tempfile.gettempdir(), 'offline-html-cache')
INLINE = re.compile(r'<!--offline-inline ([^>]+?)-->')      # 网页里写的“离线版要塞进来的脚本”，路径相对这个网页
B64 = re.compile(r'[A-Za-z0-9+/]{8000,}={0,2}')
SECRET = re.compile(rb'sk-ant-[a-z0-9]+-[\w-]{20,}|sk-(?:proj-)?[A-Za-z0-9]{40,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}'
                    rb'|AIza[\w-]{35}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----')


def check(data, where):
    """压缩后密钥扫描就看不见内容了，所以在压缩前查"""
    if SECRET.search(data):
        sys.exit('%s 里疑似有密钥，已停止打包' % where)


def rd(p):
    with open(p, encoding='utf8') as f:
        return f.read()


def pack(data):
    """带缓存的 codec.pack，改一个项目不用全部重压"""
    os.makedirs(CACHE, exist_ok=True)
    key = hashlib.sha1(rd(os.path.join(HERE, 'codec.py')).encode() + data).hexdigest()
    p = os.path.join(CACHE, key)
    if os.path.exists(p):
        with open(p, 'rb') as f:
            return pickle.load(f)
    r = codec.pack(data)
    with open(p + '.tmp%d' % os.getpid(), 'wb') as f:
        pickle.dump(r, f)
    os.replace(f.name, p)
    return r


class Payload:
    def __init__(self):
        self.items, self.seen = [], {}

    def add(self, data):
        k = hashlib.sha1(data).digest()
        if k not in self.seen:
            check(gzip.decompress(data) if data[:2] == b'\x1f\x8b' else data, '模型数据')
            self.seen[k] = len(self.items)
            self.items.append(pack(data))
        return self.seen[k]


def slim(s, pl):
    """大块 base64 换成 __blob64__(i)，去掉联网字体，重复图片只留一份"""
    s = re.sub(r'<link\b[^>]*https://fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*', '', s)
    out, e = [], 0
    for m in B64.finditer(s):
        a, b = m.span()
        l, r = s[a - 1], s[b:b + 1]
        if not (l == r and l in '"\'`' or l == '>' and r == '<'):
            continue
        t = m[0].rstrip('=')
        d = base64.b64decode(t + '=' * (-len(t) % 4))
        if d[:4] not in (b'RIFF', b'\x89PNG', b'wOF2') and d[:2] != b'\xff\xd8':
            p = pl.add(d)
            if l == '>':
                c = s.index('>', b) + 1
                out += [s[e:a], s[b:c], '<script>__fill__(%d)</script>' % p]
                e = c
            else:
                out += [s[e:a - 1], '__blob64__(%d)' % p]
                e = b + 1
    s = ''.join(out) + s[e:]
    seen, dup = {}, 0

    def img(m):
        nonlocal dup
        if m[1] in seen:
            dup += 1
            return '<img data-c="%d"' % seen[m[1]]
        seen[m[1]] = len(seen)
        return '<img data-d="%d" src="%s"' % (seen[m[1]], m[1])
    t = re.sub(r'<img src="(data:image/[^"]{4000,})"', img, s)
    if dup:
        js = ("<script>document.querySelectorAll('[data-c]').forEach(function(e){"
              "e.src=document.querySelector('[data-d=\"'+e.dataset.c+'\"]').src})</script>")
        i = t.rfind('</body>')
        s = t[:i] + js + t[i:] if i >= 0 else t + js
    return s


def inject(s, js):
    i = s.index('<script')
    return s[:i] + '<script>' + js + '</script>' + s[i:]


def decoder(pl):
    # 几 MB 的 base64 里会碰巧出现密钥的开头字母，被扫描工具误报。中间加个空格，atob 会忽略它
    items = [[re.sub('AIza|AKIA', lambda m: m[0][:2] + ' ' + m[0][2:], p[0])] + list(p[1:]) for p in pl.items]
    return rd(os.path.join(HERE, 'decode.js')).replace('__PAYLOAD__', json.dumps(items, separators=(',', ':')))


def extras(f):
    """网页用到时才载入的脚本（模型），离线版里没有旁边的文件夹，要一起塞进去"""
    return [os.path.join(os.path.dirname(f), p) for m in INLINE.findall(rd(f)) for p in m.split()]


def with_extras(f):
    return INLINE.sub(lambda m: ''.join('<script>%s</script>\n' % rd(os.path.join(os.path.dirname(f), p)).strip() for p in m[1].split()), rd(f))


def sources(name, pats):
    """-> (根目录, 源文件列表)。'../' 开头的在旁边的仓库里，那个仓库不在时返回空列表"""
    root = ROOT if pats[0].startswith('../') else os.path.join(ROOT, name)
    return root, [f for p in pats for f in sorted(glob.glob(os.path.join(root, p)))]


def digest(files):
    """源网页 + 打包工具的指纹。换行统一成 \\n，Windows 和 Linux 上算出来一样"""
    h = hashlib.sha1()
    for f in [os.path.join(HERE, t) for t in ('codec.py', 'decode.js', 'frame.js', 'shell.html')] + files + [e for f in files for e in extras(f)]:
        with open(f, 'rb') as g:
            h.update(hashlib.sha1(g.read().replace(b'\r\n', b'\n')).digest())
    return h.hexdigest()[:16]


def build(num, name, pats):
    root, files = sources(name, pats)
    for f in files:
        check(B64.sub('', rd(f)).encode(), f)     # 长串 base64 在 Payload.add 里解码后再查
    pl, raw = Payload(), sum(os.path.getsize(g) for f in files for g in [f] + extras(f))
    if len(files) == 1:
        t = with_extras(files[0])
        t = slim(t, pl)
        if pl.items:
            t = inject(t, decoder(pl))
    else:
        rel = [os.path.relpath(f, root).replace(os.sep, '/') for f in files]
        pl.items.append(None)
        frame = rd(os.path.join(HERE, 'frame.js'))
        pages = []
        for f in files:
            s = slim(with_extras(f), pl)
            s = s.replace('../../液体调压阀/index.html', '10-液体调压阀.html').replace('../液体调压阀/index.html', '10-液体调压阀.html')
            pages.append(inject(s, frame).encode())
        title = re.search(r'<title>(.*?)</title>', rd(files[0]), re.S)[1]
        pl.items[0] = pack(b''.join(pages))
        t = rd(os.path.join(HERE, 'shell.html'))
        for k, v in (('__TITLE__', title), ('__NAMES__', json.dumps(rel, ensure_ascii=False)),
                     ('__SIZES__', json.dumps([len(p) for p in pages])), ('__DECODE__', decoder(pl))):
            t = t.replace(k, v, 1)
    out = '%s-%s.html' % (num, name)
    with open(os.path.join(OUT, out), 'w', encoding='utf8', newline='\n') as f:
        f.write(t)
    b = t.encode()
    return num, dict(file=out, src=digest(files), ver=hashlib.sha1(b).hexdigest()[:10], pages=len(files),
                     raw=raw, size=len(b), zip=len(zlib.compress(b, 6)))


def load():
    """读收录清单，顺便查编号重复和漏登记的项目"""
    cfg = json.loads(rd(os.path.join(HERE, 'projects.json')))
    jobs = {}
    for g in cfg['groups']:
        for i in g['items']:
            if i[0] in jobs:
                sys.exit('projects.json 里编号 %s 重复了' % i[0])
            jobs[i[0]] = (i[1], i[2] if len(i) > 2 else ['index.html'])
    known = {n for n, _ in jobs.values()} | set(cfg['skip'])
    new = [d for d in sorted(os.listdir(ROOT)) if d not in known and d != os.path.basename(OUT)
           and os.path.exists(os.path.join(ROOT, d, 'index.html'))]
    if new:
        n = max(int(k) for k in jobs if k.isdigit()) + 1
        sys.exit('这些演示还没登记，在 offline-html/tools/projects.json 里选个分组加上（不收录的写进 skip）：\n'
                 + '\n'.join('  ["%02d", "%s"]' % (n + k, d) for k, d in enumerate(new)))
    return cfg['groups'], jobs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--all', action='store_true', help='全部重打')
    ap.add_argument('--catalog', action='store_true', help='只重新生成目录页和 sw.js')
    ap.add_argument('--check', action='store_true', help='只检查，有漏打的返回 1')
    a = ap.parse_args()
    groups, jobs = load()
    old = json.loads(rd(STATE)) if os.path.exists(STATE) else {}
    if a.catalog:
        missing = [n for n in jobs if n not in old]
        if missing:
            sys.exit('state.json 缺少编号 %s，请先运行不带 --catalog 的 pack.py' % ', '.join(missing))
        res = {n: old[n] for n in jobs}
        catalog(groups, res)
        print('已更新目录页和 sw.js（共 %d 个项目）' % len(res))
        return
    todo = []
    for num, (name, pats) in jobs.items():
        files, st = sources(name, pats)[1], old.get(num)
        done = st and st['file'] == '%s-%s.html' % (num, name) and os.path.exists(os.path.join(OUT, st['file']))
        if not files:
            if not done or not pats[0].startswith('../'):
                sys.exit('找不到 %s 的网页：%s' % (name, pats))
            print('%s %s：源文件不在这台电脑上，沿用现有的离线版' % (num, name))
        elif a.all or not done or st['src'] != digest(files):
            todo.append(num)
    if a.check:
        print('\n'.join('要重打：%s %s' % (n, jobs[n][0]) for n in todo) or '离线版都是最新的')
        sys.exit(bool(todo))
    res = {k: v for k, v in old.items() if k in jobs}
    with ProcessPoolExecutor(2) as ex:
        for f in [ex.submit(build, n, *jobs[n]) for n in todo]:
            num, r = f.result()
            res[num] = r
            print('%s  %d 页  %.2f -> %.2f MB' % (r['file'], r['pages'], r['raw'] / 1e6, r['size'] / 1e6), flush=True)
    for f in {v['file'] for v in old.values()} - {v['file'] for v in res.values()}:     # 改名或撤下的
        if os.path.exists(os.path.join(OUT, f)):
            os.remove(os.path.join(OUT, f))
    res = {n: res[n] for n in jobs}
    catalog(groups, res)
    with open(STATE, 'w', encoding='utf8', newline='\n') as f:
        f.write('{\n' + ',\n'.join('%s: %s' % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in res.items()) + '\n}\n')
    print('重打了 %d 个，共 %d 个，%.1f MB' % (len(todo), len(res), sum(r['size'] for r in res.values()) / 1e6))


def catalog(groups, res):
    """目录页 index.html 和断网缓存 sw.js"""
    rows = []
    for g in groups:
        rows.append('<h2>%s</h2>' % g['group'])
        for i in g['items']:
            r = res[i[0]]
            rows.append('<div class="r"><a class="t" href="{0}" data-title="{2}"><b>{1}</b><span>{2}<small>{3:.1f} MB{4}</small></span></a>'
                        '<a class="d" href="{0}" download="{0}">下载</a></div>'.format(
                            html.escape(r['file']), i[0], html.escape(i[1]), max(r['size'] / 1e6, .1),
                            '，%d 页合一' % r['pages'] if r['pages'] > 1 else ''))
    vers = json.dumps({r['file']: r['ver'] for r in res.values()}, ensure_ascii=False)
    t = rd(os.path.join(HERE, 'catalog.html'))
    for k, v in (('__ROWS__', '\n'.join(rows)), ('__FILES__', vers), ('__COUNT__', str(len(res))),
                 ('__ZIPMB__', '%.0f' % (sum(r['zip'] for r in res.values()) / 1e6))):
        t = t.replace(k, v)
    for name, body in (('index.html', t), ('sw.js', rd(os.path.join(HERE, 'sw.js')).replace('__FILES__', vers))):
        with open(os.path.join(OUT, name), 'w', encoding='utf8', newline='\n') as f:
            f.write(body)


if __name__ == '__main__':
    main()
