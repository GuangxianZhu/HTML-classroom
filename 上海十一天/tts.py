#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Read narration.json, write audio/<id>.mp3 with Microsoft Edge TTS (needs internet).

pip install edge-tts
python tts.py
"""
import asyncio, hashlib, json, pathlib

import edge_tts

HERE = pathlib.Path(__file__).resolve().parent
VOICE = "zh-CN-XiaoxiaoNeural"
RATE = "-8%"


async def main():
    nar = json.loads((HERE / "narration.json").read_text("utf-8"))
    out = HERE / "audio"
    out.mkdir(exist_ok=True)
    mf = out / "manifest.json"
    man = json.loads(mf.read_text("utf-8")) if mf.exists() else {}
    for key, text in nar.items():
        h = hashlib.sha1((VOICE + RATE + text).encode("utf-8")).hexdigest()
        f = out / f"{key}.mp3"
        if f.exists() and man.get(key) == h:
            continue
        last = None
        for _ in range(3):
            try:
                await edge_tts.Communicate(text, VOICE, rate=RATE).save(str(f))
                last = None
                break
            except Exception as e:  # network hiccup: retry
                last = e
                await asyncio.sleep(2)
        if last:
            raise last
        man[key] = h
        mf.write_text(json.dumps(man, indent=1, sort_keys=True), "utf-8")
        print("ok", key, f.stat().st_size, flush=True)
    for f in out.glob("*.mp3"):
        if f.stem not in nar:
            print("stale (not in narration.json):", f.name)
    print("done", len(nar), flush=True)


if __name__ == "__main__":
    asyncio.run(main())
