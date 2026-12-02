import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const sampleRate = 44100;
const tau = 2 * Math.PI;
const maxOutput = 512 * 1024 * 1024;
const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';

function run(program, args, options = {}) {
  return execFileSync(program, args, {
    windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: maxOutput, ...options,
  });
}

function audioFile(project, name) {
  if (typeof name !== 'string' || !name || path.isAbsolute(name)) throw Error('Audio files must have project-relative paths.');
  const filename = path.resolve(project, name);
  const relative = path.relative(project, filename);
  if (relative === '..' || relative.startsWith('..' + path.sep) || !fs.statSync(filename).isFile()) {
    throw Error('Expected a file inside the project: ' + name);
  }
  return filename;
}

function decode(file, channels, filters = []) {
  const args = ['-nostdin', '-v', 'error', '-i', file, '-vn'];
  if (filters.length) args.push('-af', filters.join(','));
  args.push('-ar', String(sampleRate), '-ac', String(channels), '-f', 'f32le', 'pipe:1');
  const bytes = run(ffmpeg, args);
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

function writeWav(file, samples, channels) {
  const bytes = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  run(ffmpeg, ['-nostdin', '-v', 'error', '-y', '-f', 'f32le', '-ar', String(sampleRate),
    '-ac', String(channels), '-i', 'pipe:0', '-c:a', 'pcm_s16le', file], {input: bytes});
}

function trimVoice(samples) {
  const threshold = 0.001;
  let start = 0, end = samples.length;
  while (start < end && Math.abs(samples[start]) < threshold) start++;
  while (end > start && Math.abs(samples[end - 1]) < threshold) end--;
  if (end - start < 0.06 * sampleRate) throw Error('A narration take decoded to silence.');
  const pad = Math.round(sampleRate * 0.035);
  return samples.subarray(Math.max(0, start - pad), Math.min(samples.length, end + pad));
}

function available(program) {
  try { run(program, ['--version']); return true; } catch { return false; }
}

function speak(takes, language, name, stage) {
  if (!takes.length) return;
  if (process.platform === 'win32') {
    const job = path.join(stage, 'speech-job.json');
    fs.writeFileSync(job, JSON.stringify({language, name, takes}));
    const helper = fileURLToPath(new URL('./speak-windows.ps1', import.meta.url));
    run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', fs.readFileSync(helper, 'utf8')], {
      env: {...process.env, PRODUCT_FILM_SPEECH_JOB: job},
    });
    return;
  }
  if (process.platform === 'darwin') {
    if (!name) {
      const listing = run('say', ['-v', '?'], {encoding: 'utf8'}).split(/\r?\n/);
      const voices = listing.map(line => line.match(/^(.+?)\s+([a-z]{2,3}_[A-Z]{2})\s+#/)).filter(Boolean);
      const locale = language.replace('-', '_').toLowerCase();
      const selected = voices.find(v => v[2].toLowerCase() === locale) ||
        voices.find(v => v[2].split('_')[0] === locale.split('_')[0]);
      if (!selected) throw Error('No local macOS voice matched ' + language + '. Supply voice.name or narration files.');
      name = selected[1].trim();
    }
    for (const take of takes) {
      const input = take.output + '.txt';
      fs.writeFileSync(input, take.text);
      run('say', ['-v', name, '-o', take.output, '--file-format=WAVE', '--data-format=LEI16@22050', '-f', input]);
    }
    return;
  }
  const program = ['espeak-ng', 'espeak'].find(available);
  if (!program) throw Error('Install espeak-ng or supply a project-relative recording in each narration cue’s file property.');
  for (const take of takes) run(program, ['-v', name || language.toLowerCase(), '-w', take.output, '--stdin'], {input: take.text});
}

function makeScore(frames, duration) {
  const score = new Float32Array(frames * 2);
  const beat = 60 / 94;
  const chords = [[50,57,61,66], [47,54,57,62], [43,50,54,59], [45,52,56,62]];
  const hz = note => 440 * 2 ** ((note - 69) / 12);
  for (let step = 0; step * beat / 2 < duration; step++) {
    const start = Math.round(step * beat / 2 * sampleRate);
    const chord = chords[Math.floor(step / 8) % chords.length];
    const bass = step % 4 === 0;
    const note = bass ? chord[0] - 12 : chord[[1,2,1,3,2,1,3,2][step % 8]] + 12;
    const length = Math.min(frames - start, Math.ceil((bass ? 0.74 : 0.50) * sampleRate));
    const pitch = hz(note);
    const pan = bass ? 0 : step % 2 === 0 ? 0.27 : -0.27;
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const env = (1 - Math.exp(-t * (bass ? 65 : 160))) * Math.exp(-t * (bass ? 6.8 : 13));
      const phase = tau * pitch * t;
      const value = env * (Math.sin(phase) + 0.16 * Math.sin(2 * phase)) * (bass ? 0.12 : 0.073);
      const offset = (start + i) * 2;
      score[offset] += value * (1 - pan);
      score[offset + 1] += value * (1 + pan);
    }
  }
  return score;
}

function realNumber(value, label) {
  if (!Number.isFinite(value)) throw Error(label + ' must be a finite number.');
  return value;
}

function produce(project) {
  const film = JSON.parse(fs.readFileSync(path.join(project, 'film.json'), 'utf8').replace(/^\uFEFF/, ''));
  const duration = realNumber(film.duration, 'duration');
  if (duration <= 0) throw Error('duration must be positive.');
  const config = film.audio || {};
  const frames = Math.round(duration * sampleRate);
  const language = film.language || 'en-US';
  const rate = realNumber(film.voice?.rate ?? 1, 'voice.rate');
  if (rate < 0.5 || rate > 2) throw Error('voice.rate is a speed multiplier from 0.5 to 2.');
  const clicks = film.clicks || [];
  for (const time of clicks) {
    if (realNumber(time, 'click time') < 0 || time >= duration) throw Error('A click lies outside the film.');
  }
  const work = path.join(project, 'audio-work');
  const assets = path.join(project, 'assets');
  fs.mkdirSync(work, {recursive: true});
  fs.mkdirSync(assets, {recursive: true});
  const stage = fs.mkdtempSync(path.join(work, 'build-'));
  try {
    const cues = (film.narration || []).map((cue, i) => {
      const {at, end, text} = cue;
      if (realNumber(at, 'cue.at') < 0 || realNumber(end, 'cue.end') <= at || end > duration) {
        throw Error('Invalid narration window at cue ' + (i + 1));
      }
      if (!cue.file && (typeof text !== 'string' || !text.trim())) throw Error('Expected narration text or file at cue ' + (i + 1));
      const output = cue.file ? audioFile(project, cue.file) : path.join(stage, 'take-' + (i + 1) + '.wav');
      return {at, end, text, output, recorded: Boolean(cue.file), number: i+1};
    }).sort((a, b) => a.at - b.at);
    speak(cues.filter(c => !c.recorded), language, film.voice?.name, stage);
    const voice = new Float32Array(frames);
    let previousEnd = 0;
    for (const cue of cues) {
      const filters = !cue.recorded && rate !== 1 ? ['atempo=' + rate] : [];
      let take = trimVoice(decode(cue.output, 1, filters));
      const slot = Math.floor((cue.end - cue.at) * sampleRate);
      if (take.length > slot) {
        const ratio = take.length / slot;
        if (ratio > 1.23) throw Error('Cue ' + cue.number + ' needs ' + (take.length/sampleRate).toFixed(2) +
          ' s. Widen its ' + (cue.end-cue.at).toFixed(2) + ' s window or shorten the line.');
        const trimmed = path.join(stage, 'trimmed-' + cue.number + '.wav');
        writeWav(trimmed, take, 1);
        take = trimVoice(decode(trimmed, 1, ['atempo=' + (ratio * 1.03)]));
        if (take.length > slot) throw Error('Widen the window for cue ' + cue.number + ' to preserve the full line.');
      }
      const start = Math.round(cue.at * sampleRate);
      if (start < previousEnd) throw Error('Cue ' + cue.number + ' overlaps the previous spoken line.');
      previousEnd = start + take.length;
      let energy = 0, count = 0, peak = 0;
      for (const s of take) if (Math.abs(s) > 0.008) {energy += s*s; count++; peak = Math.max(peak, Math.abs(s));}
      const gain = Math.min(0.75 / Math.max(0.01,peak), 0.16 / Math.sqrt(energy / Math.max(1,count) || 1), 12);
      for (let j = 0; j < take.length && start+j < frames; j++) voice[start+j] = take[j] * gain;
      console.log('Cue %d: %s–%s s', cue.number, cue.at.toFixed(2), (previousEnd/sampleRate).toFixed(2));
    }
    let bed = new Float32Array(frames * 2);
    if (config.music !== false) {
      if (config.musicFile) {
        const external = decode(audioFile(project, config.musicFile), 2);
        if (external.length < frames*2-2) throw Error('Extend the supplied music to cover the film or use the built-in score.');
        bed.set(external.subarray(0, bed.length));
        let peak = 0;
        for (const s of bed) peak = Math.max(peak, Math.abs(s));
        const gain = peak ? 0.19 / peak : 0;
        for (let i=0; i<bed.length; i++) bed[i] *= gain;
      } else bed = makeScore(frames, duration);
    }
    const mix = new Float32Array(frames * 2);
    let envelope = 0;
    for (let i=0; i<frames; i++) {
      const t = i / sampleRate;
      envelope = Math.max(Math.abs(voice[i]), envelope * 0.99989);
      const duck = 1 - 0.65 * Math.min(1, envelope * 16);
      const fade = Math.min(1, t / 0.28, (duration-t) / 0.65);
      for (let ch=0; ch<2; ch++) {
        const index = i*2+ch;
        bed[index] *= fade * duck;
        mix[index] = bed[index] + voice[i];
      }
    }
    const effects = new Float32Array(frames);
    for (const at of clicks) {
      const start = Math.round(at * sampleRate);
      const n = Math.min(frames-start, Math.round(0.043*sampleRate));
      for (let i=0; i<n; i++) {
        const t = i/sampleRate;
        const tick = (1-Math.exp(-t*1800))*Math.exp(-t*146)*Math.sin(tau*(1360*t-5300*t*t))*0.105;
        effects[start+i] += tick;
        mix[(start+i)*2] += tick; mix[(start+i)*2+1] += tick;
      }
    }
    let peak = 0;
    for (const s of mix) peak = Math.max(peak, Math.abs(s));
    if (peak > 0.89) for (let i=0; i<mix.length; i++) mix[i] *= 0.89/peak;
    writeWav(path.join(stage, 'voice.wav'), voice, 1);
    writeWav(path.join(stage, 'music.wav'), bed, 2);
    writeWav(path.join(stage, 'clicks.wav'), effects, 1);
    writeWav(path.join(stage, 'mix.wav'), mix, 2);
    for (const stem of ['voice.wav', 'music.wav', 'clicks.wav']) {
      fs.renameSync(path.join(stage, stem), path.join(work, stem));
    }
    fs.renameSync(path.join(stage, 'mix.wav'), path.join(assets, 'mix.wav'));
    console.log('Wrote assets/mix.wav (%s s, stereo, %s Hz).', duration, sampleRate);
  } finally {
    if (path.dirname(path.resolve(stage)) === path.resolve(work) && path.basename(stage).startsWith('build-')) {
      fs.rmSync(stage, {recursive: true, force: true});
    }
  }
}

try {
  if (!process.argv[2]) throw Error('Usage: node make-audio.mjs <project-dir>');
  produce(path.resolve(process.argv[2]));
} catch (err) {
  const detail = err.stderr?.toString().trim();
  console.error(detail || err.message);
  process.exitCode = 1;
}
