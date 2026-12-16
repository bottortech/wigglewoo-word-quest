#!/usr/bin/env python3
"""Build read-along word timings, and the comprehension-question clips.

Listens to each recording with a local Whisper model, lines the spoken words
up with the words shown on screen, and writes src/audio/voTimings.ts. With
--questions it also splits each "<fact-id>-question.wav" into prompt/choice
clips, so answers can be read in their shuffled on-screen order.

Setup (nothing leaves this machine except the one-time model download):
    uv venv -p 3.11 .vo && uv pip install -p .vo/bin/python faster-whisper
Run from the repo root:
    .vo/bin/python scripts/build-vo-timings.py [--questions FOLDER] [--model base.en]

Needs ffmpeg. Without --questions, existing question timings are kept.
Prints anything where the recording and the on-screen words disagree.
"""
import argparse, difflib, glob, json, os, re, subprocess
import numpy as np

AUDIO = "public/assets/audio"
OUT = "src/audio/voTimings.ts"
CACHE = os.path.join(os.environ.get("TMPDIR", "/tmp"), "ww-vo-transcripts.json")
RATE = 16000
# The question session was recorded about 4.5 dB quieter than the facts.
QUESTION_FILTER = "volume=4.5dB,alimiter=limit=0.89:level=false"
# Delivered file name -> fact id, where the two differ.
FILE_ALIASES = {"knighs-code": "knights-code", "camoflage": "camouflage"}
NUMBERS = {"1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "7": "seven", "8": "eight", "20": "twenty",
           "metre": "meter", "centimetre": "centimeter", "armour": "armor", "colour": "color", "ok": "okay",
           "sea": "c"}  # the letter C

def norm(word):
    w = re.sub(r"[^a-z0-9]", "", word.lower().replace("’", "'"))
    return NUMBERS.get(w, w)

def samples(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768

def loudness(x):
    """dB per 10 ms frame, relative to the loudest frame."""
    n = len(x) // 160
    rms = np.sqrt((x[: n * 160].reshape(n, 160) ** 2).mean(1) + 1e-10)
    return 20 * np.log10(rms / rms.max())

class Listener:
    def __init__(self, model):
        self.model_name, self.model = model, None
        self.cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    def words(self, path, start=None, end=None):
        """[word, start, end] for a file, or for just one phrase of it."""
        key = f"{self.model_name}|{os.path.abspath(path)}|{os.path.getsize(path)}|{start}|{end}"
        if key not in self.cache:
            if self.model is None:
                from faster_whisper import WhisperModel
                self.model = WhisperModel(self.model_name, device="cpu", compute_type="int8")
            x, lead = samples(path), 0
            if start is not None:
                pad = np.zeros(RATE // 2, np.float32)
                x = np.concatenate([pad, x[int(max(0, start - 0.1) * RATE): int((end + 0.1) * RATE)], pad])
                lead = max(0, start - 0.1) - 0.5
            segs, _ = self.model.transcribe(x, word_timestamps=True, condition_on_previous_text=False)
            self.cache[key] = [[w.word.strip(), w.start + lead, w.end + lead] for s in segs for w in s.words]
            json.dump(self.cache, open(CACHE, "w"))
        return self.cache[key]

def align(shown, heard):
    """[start, end] for each shown word, or None if it isn't in the recording."""
    a, b = [norm(w) for w in shown], [norm(w[0]) for w in heard]
    out = [None] * len(shown)
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == "equal":
            for k in range(i2 - i1):
                out[i1 + k] = [heard[j1 + k][1], heard[j1 + k][2]]
        elif op == "replace":
            # Same words heard or split differently: share the time by length.
            left, right = "".join(a[i1:i2]), "".join(b[j1:j2])
            if difflib.SequenceMatcher(None, left, right).ratio() < 0.5:
                continue
            start, end = heard[j1][1], heard[j2 - 1][2]
            total, at = max(1, len(left)), start
            for k in range(i1, i2):
                step = (end - start) * len(a[k]) / total
                out[k] = [at, at + step]; at += step
    return out

def report(label, shown, times, heard):
    missing = [w for w, t in zip(shown, times) if t is None and norm(w)]
    if missing:
        print(f"CHECK {label}: not heard {missing}\n      heard: {' '.join(w[0] for w in heard)}")

def phrases(db):
    """(start, end) of each stretch of speech, split at pauses of 150 ms or more."""
    loud = np.flatnonzero(db > -35)
    groups = np.split(loud, np.flatnonzero(np.diff(loud) >= 15) + 1)
    return [(g[0] / 100, (g[-1] + 1) / 100) for g in groups if len(g) >= 8 and db[g].max() > -25]

def time_script(label, words, path, listen):
    """Time a recording that reads `words` in full. Every word gets a time.

    Each phrase is transcribed on its own, the script is divided between the
    phrases to fit best, and any word that was misheard is spaced between its
    neighbours without leaving its phrase."""
    runs = phrases(loudness(samples(path)))
    heard = [listen.words(path, *r) for r in runs]
    text = ["".join(norm(w[0]) for w in h) for h in heard]
    keys = [norm(w) for w in words]
    n = len(words)
    best = {0: (0.0, [])}  # words used so far -> (score, where each phrase ends)
    for spoken in text:
        step = {}
        for i, (score, ends) in best.items():
            for j in range(i, n + 1):
                mine = "".join(keys[i:j])
                size = len(mine) + len(spoken)
                fit = difflib.SequenceMatcher(None, mine, spoken, autojunk=False).ratio() * size if size else 0
                if j not in step or score + fit > step[j][0]:
                    step[j] = (score + fit, ends + [j])
        best = step
    score, ends = best[n]
    quality = score / max(1, len("".join(keys)) + len("".join(text)))
    whole = [norm(w[0]) for w in listen.words(path)]
    said = set(whole) | {norm(w[0]) for h in heard for w in h}
    unheard = [w for w, k in zip(words, keys) if k and k not in said]
    if quality < 0.93 or unheard:
        print(f"CHECK {label}: match {quality:.2f}, not heard {unheard}\n      script: {' '.join(words)}\n      heard:  {' | '.join(' '.join(w[0] for w in h) for h in heard)}")
    times, at = [], 0
    for (start, end), h, j in zip(runs, heard, ends):
        mine = words[at:j]
        times += fill(align(mine, h), mine, start, end); at = j
    return times, runs, ends

def fill(times, words, start, end):
    """Clamp to the phrase and space out words that have no time."""
    known = [None if t is None else [min(max(t[0], start), end), min(max(t[1], start), end)] for t in times]
    i = 0
    while i < len(known):
        if known[i] is not None:
            i += 1; continue
        j = i
        while j < len(known) and known[j] is None:
            j += 1
        left = known[i - 1][1] if i else start
        right = known[j][0] if j < len(known) else end
        if right - left < 0.08 * (j - i):  # no room: borrow from the neighbour
            if i: left = known[i - 1][1] = (known[i - 1][0] + known[i - 1][1]) / 2
            if j < len(known): right = known[j][0] = (known[j][0] + known[j][1]) / 2
        sizes = [len(norm(w)) or 0.01 for w in words[i:j]]
        for k, size in zip(range(i, j), sizes):
            known[k] = [left, left + (right - left) * size / sum(sizes)]; left = known[k][1]
        i = j
    if known:
        known[0][0] = start
    return known

def facts():
    src = open("src/game/exploreData.ts", encoding="utf-8").read()
    s = r'("(?:[^"\\]|\\.)*")'
    pat = re.compile(rf'id: {s},\s*name: {s},\s*emoji: "[^"]*",\s*core: {s},\s*audioSrc: {s},.*?prompt: {s},\s*choices: (\[[^\]]*\])', re.S)
    for m in pat.finditer(src):
        v = [json.loads(g) for g in m.groups()]
        yield dict(id=v[0], name=v[1], core=v[2], audio="public" + v[3], prompt=v[4], choices=v[5])

def clips_on_screen():
    """Every <ReadAlongText clip="x" text="y" />, plus the few built in code."""
    found = []
    for path in glob.glob("src/**/*.tsx", recursive=True):
        found += re.findall(r'<ReadAlongText clip="([^"]+)" text="([^"]+)"', open(path, encoding="utf-8").read())
    found += [("onboarding-tap-c", "Let's make CAT! Tap the C potion."),
              ("onboarding-tap-a", "Now tap the A potion."),
              ("onboarding-tap-t", "Last one — tap the T potion!"),
              ("discover-complete", "Room complete!")]
    return sorted(set(found))

def clip_path(slug):
    """Same lookup order as SoundEffects.ts."""
    for p in (f"{AUDIO}/WiggleWooAdditionalLines/{slug}.wav", f"{AUDIO}/events/{slug}.m4a", f"{AUDIO}/phrases/{slug}.m4a"):
        if os.path.exists(p):
            return p
    raise SystemExit(f"no recording for clip {slug}")

def shift(times, by):
    return [None if t is None else [round(max(0, t[0] - by), 2), round(max(0, t[1] - by), 2)] for t in times]

def build_question(fact, path, listen):
    parts = [fact["prompt"].split()] + [c.split() for c in fact["choices"]]
    last = len(parts) - 1
    spoken = parts[:last] + [["Or"] + parts[last]]
    times, runs, ends = time_script(fact["id"] + " question", [w for p in spoken for w in p], path, listen)
    split, bounds, at = [], [0.0], 0
    for p in spoken:
        split.append(times[at: at + len(p)]); at += len(p)
        if at in ends:
            k = len(ends) - 1 - ends[::-1].index(at)
            # Cut in the middle of the pause after this part.
            bounds.append((runs[k][1] + runs[k + 1][0]) / 2 if k + 1 < len(runs) else len(samples(path)) / RATE)
        else:
            raise SystemExit(f"{fact['id']}: no pause after {' '.join(p)!r}")
    folder = f"{AUDIO}/questions/{fact['id']}"
    os.makedirs(folder, exist_ok=True)
    for i, name in enumerate(["prompt"] + [f"choice-{k}" for k in range(1, last + 1)]):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-af",
                        f"atrim={bounds[i]}:{bounds[i+1]},asetpts=N/SR/TB,{QUESTION_FILTER}",
                        "-ac", "1", "-ar", "44100", "-c:a", "aac", "-b:a", "96k", f"{folder}/{name}.m4a"], check=True)
    result = [shift(t, bounds[i]) for i, t in enumerate(split)]
    result[last] = result[last][1:]  # "Or" is spoken but not on screen
    return {"prompt": result[0], "choices": result[1:]}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--questions"); ap.add_argument("--model", default="base.en")
    args = ap.parse_args()
    listen, all_facts = Listener(args.model), list(facts())
    print(len(all_facts), "facts")

    fact_times = {}
    for f in all_facts:
        title, core = f["name"].split(), f["core"].split()
        t, _, _ = time_script(f["id"] + " fact", title + core, f["audio"], listen)
        fact_times[f["id"]] = shift(t[len(title):], 0)

    if args.questions:
        files = {}
        for p in glob.glob(args.questions + "/**/*-question.wav", recursive=True):
            stem = os.path.basename(p)[: -len("-question.wav")]
            if not stem.startswith("._"):
                files[FILE_ALIASES.get(stem, stem)] = p
        print("missing:", [f["id"] for f in all_facts if f["id"] not in files], "unused:", set(files) - {f["id"] for f in all_facts})
        question_times = {f["id"]: build_question(f, files[f["id"]], listen) for f in all_facts if f["id"] in files}
    else:
        question_times = json.loads(re.search(r"QUESTION_TIMINGS[^=]*= (.*);\n", open(OUT, encoding="utf-8").read()).group(1))

    clip_times = {}
    for slug, text in clips_on_screen():
        path = clip_path(slug); heard = listen.words(path); shown = text.split()
        t = align(shown, heard)
        # The transcriber can start a word inside the silence before it.
        runs = phrases(loudness(samples(path)))
        for w in t:
            later = [r[0] for r in runs if w and r[1] > w[0]]
            if later: w[0] = min(max(w[0], later[0]), w[1])
        report("clip " + slug, shown, t, heard)
        clip_times.setdefault(slug, {})[text] = shift(t, 0)

    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    with open(OUT, "w", encoding="utf-8") as o:
        o.write("// Generated by scripts/build-vo-timings.py. Do not edit by hand.\n"
                "// One [start, end] in seconds per on-screen word; null = not spoken.\n"
                'import type { WordTiming } from "./readAlong";\n\n'
                "/** By fact id, for the fact's `core` text. */\n"
                f"export const FACT_TIMINGS: Record<string, WordTiming[]> = {dump(fact_times)};\n\n"
                "/** By fact id. Choices are in authored order, one recording each. */\n"
                f"export const QUESTION_TIMINGS: Record<string, {{ prompt: WordTiming[]; choices: WordTiming[][] }}> = {dump(question_times)};\n\n"
                "/** By clip slug, then by the exact on-screen text. */\n"
                f"export const CLIP_TIMINGS: Record<string, Record<string, WordTiming[]>> = {dump(clip_times)};\n")

if __name__ == "__main__":
    main()
