"""Generate expressive narration takes with edge-tts and fit them into film.json.

For each film.json narration cue that has `text` but no `file`, this writes
assets/vo/cueNN.mp3 with a neural voice, measures it with ffprobe, then stores
`file`, `spoken` (seconds) and a safe `end` on the cue. Cues that already have a
file are only measured. Overlaps with the next cue are reported, not hidden.

Usage (inside the film project):
    python -I tools/make-voice.py [--voice en-US-AndrewMultilingualNeural] [--rate +6%] [--force]

Requires: pip install edge-tts, plus ffprobe on PATH (or FFPROBE_PATH).
"""
import argparse, json, os, subprocess, sys, shutil

ap = argparse.ArgumentParser()
ap.add_argument('--voice', default=None)
ap.add_argument('--rate', default=None)
ap.add_argument('--force', action='store_true', help='regenerate takes that already have a file')
ap.add_argument('--retries', type=int, default=3)
args = ap.parse_args()

film_path = 'film.json'
film = json.load(open(film_path, encoding='utf-8-sig'))
tts = (film.get('voice') or {}).get('tts') or {}
voice = args.voice or tts.get('name') or 'en-US-AndrewMultilingualNeural'
rate = args.rate or tts.get('rate') or '+6%'
ffprobe = os.environ.get('FFPROBE_PATH', 'ffprobe')
edge = shutil.which('edge-tts')
if not edge:
    sys.exit('edge-tts not found. Install it with: pip install edge-tts')
os.makedirs('assets/vo', exist_ok=True)

def duration(path):
    out = subprocess.run([ffprobe, '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True)
    try: return float(out.stdout.strip())
    except ValueError: return 0.0

cues = film.get('narration') or []
cues.sort(key=lambda c: c['at'])
for i, cue in enumerate(cues):
    target = cue.get('file') or f'assets/vo/cue{i + 1:02d}.mp3'
    if args.force or not cue.get('file') or not os.path.isfile(target) or duration(target) <= 0:
        for attempt in range(args.retries):
            # stdin must be closed: edge-tts otherwise consumes the caller's stdin.
            subprocess.run([edge, '--voice', voice, f'--rate={rate}', '--text', cue['text'], '--write-media', target],
                           stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
            if os.path.isfile(target) and duration(target) > 0: break
        else:
            sys.exit(f'Cue {i + 1}: edge-tts failed after {args.retries} attempts (network?). Re-run to resume.')
    cue['file'] = target.replace('\\', '/')
    cue['spoken'] = round(duration(target), 3)

problems = []
for i, cue in enumerate(cues):
    nxt = cues[i + 1]['at'] if i + 1 < len(cues) else film['duration']
    want = cue['at'] + cue['spoken'] + 0.25
    cue['end'] = round(min(want, nxt - 0.05), 3)
    if cue['at'] + cue['spoken'] > nxt - 0.05:
        problems.append(f"cue {i + 1} speaks {cue['spoken']:.2f}s from {cue['at']}s but the next cue starts at {nxt}s")
    print(f"cue {i + 1:02d}  {cue['at']:7.2f}s  {cue['spoken']:5.2f}s  {cue['text'][:60]}")

film.setdefault('voice', {}).setdefault('tts', {'engine': 'edge-tts', 'name': voice, 'rate': rate})
json.dump(film, open(film_path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
if problems:
    print('\nMove these cues later or shorten the lines:\n  ' + '\n  '.join(problems))
    sys.exit(1)
print('\nfilm.json updated. Run npm run render (not --reuse-mix) to remix the voice.')
