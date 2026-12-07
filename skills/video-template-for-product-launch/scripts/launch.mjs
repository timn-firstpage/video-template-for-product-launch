#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const toolDir = path.dirname(fileURLToPath(import.meta.url));
const manifest = {
  name: 'product-launch-film', version: '1.0.0', private: true, engines: {node: '>=22'},
  scripts: {
    'prepare-film': 'node tools/launch.mjs prepare .',
    preview: 'hyperframes preview',
    render: 'node tools/launch.mjs render .',
  },
  dependencies: {'adm-zip': '0.6.1', gsap: '3.13.0', hyperframes: '0.8.185'},
};
const usage = 'Usage: launch.mjs init <new-project> [--long-form] | prepare <project> [--reuse-mix] | render <project> [--reuse-mix]';

function init(project, longForm) {
  const starter = path.resolve(toolDir, '../assets/starter');
  if (!fs.existsSync(path.join(starter, 'film.json'))) throw Error('Run init from the installed skill directory.');
  if (fs.existsSync(project) && fs.readdirSync(project).length) throw Error('Choose an empty or new project folder.');
  // The folder is new or empty, so nothing can be overwritten. errorOnExist on the root
  // directory itself fails with EEXIST on Windows, so it is not used here.
  fs.cpSync(starter, project, {recursive: true, force: false});
  if (longForm) {
    // Overlay the multi-scene engine (index.html, film.css, film.js, film.json).
    fs.cpSync(path.resolve(toolDir, '../assets/long-form'), project, {recursive: true, force: true});
  }
  const tools = path.join(project, 'tools');
  fs.mkdirSync(tools, {recursive: true});
  for (const file of fs.readdirSync(toolDir)) {
    if (/\.(?:mjs|ps1|py)$/.test(file)) fs.copyFileSync(path.join(toolDir, file), path.join(tools, file));
  }
  fs.writeFileSync(path.join(project, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('Created', project, '\nEdit film.json and the UI. Run npm install, then npm run render inside the project.');
}

function runtimeFile(project, envKey, relativePath) {
  const candidate = process.env[envKey] ? path.resolve(process.env[envKey]) : path.join(project, 'node_modules', relativePath);
  if (!fs.statSync(candidate, {throwIfNoEntry: false})?.isFile()) {
    throw Error('Missing ' + relativePath + '. Run npm install in the project or supply ' + envKey + '.');
  }
  return candidate;
}

function localFile(project, name) {
  if (typeof name !== 'string' || !name.trim() || path.isAbsolute(name)) throw Error('Expected a project-relative file: ' + name);
  const rel = path.relative(project, path.resolve(project, name));
  if (rel.startsWith('..' + path.sep) || rel === '..' || path.isAbsolute(rel)) throw Error('File is outside the project: ' + name);
  const parts = rel.split(path.sep);
  if (parts.some(p => p.startsWith('.') || ['node_modules', 'exports'].includes(p))) throw Error('Unsupported source location: ' + name);
  let current = project;
  for (const part of parts) {
    current = path.join(current, part);
    if (fs.lstatSync(current).isSymbolicLink()) throw Error('Copy linked media into the project first: ' + name);
  }
  if (!fs.statSync(current).isFile()) throw Error('Expected a file: ' + name);
  return rel.split(path.sep).join('/');
}

function readFilm(project) {
  const film = JSON.parse(fs.readFileSync(path.join(project, 'film.json'), 'utf8').replace(/^\uFEFF/, ''));
  if (!Number.isFinite(film.duration) || film.duration <= 0) throw Error('film.duration must be a positive number of seconds.');
  if (!film.beats?.length || film.beats[0].at !== 0) throw Error('Start the first beat at 0 seconds.');
  let last = -1;
  for (const beat of film.beats) {
    if (!Number.isFinite(beat.at) || beat.at <= last || beat.at >= film.duration) throw Error('Order each beat within the film duration.');
    if (beat.screen) localFile(project, beat.screen);
    last = beat.at;
  }
  let lastState = -1;
  for (const state of film.states || []) {
    if (!Number.isFinite(state.at) || state.at <= lastState || state.at >= film.duration || state.at < 0) {
      throw Error('Order captured UI states by their time within the film.');
    }
    localFile(project, state.src);
    lastState = state.at;
  }
  if (!Number.isFinite(film.endCard?.at) || film.endCard.at <= last || film.endCard.at >= film.duration) {
    throw Error('Place the end card after the last beat and before the end of the film.');
  }
  for (const take of film.narration || []) if (take.file) localFile(project, take.file);
  if (film.audio?.musicFile) localFile(project, film.audio.musicFile);
  for (const file of film.sourceFiles || []) localFile(project, file);
  return film;
}

function run(program, args, project) {
  execFileSync(program, args, {cwd: project, stdio: 'inherit', windowsHide: true});
}

function prepare(project, film, reuseMix) {
  const assets = path.join(project, 'assets');
  fs.mkdirSync(assets, {recursive: true});
  const target = path.join(assets, 'gsap.min.js');
  if (process.env.LAUNCH_GSAP_FILE || !fs.existsSync(target)) {
    const gsap = runtimeFile(project, 'LAUNCH_GSAP_FILE', 'gsap/dist/gsap.min.js');
    if (path.resolve(gsap) !== path.resolve(target)) fs.copyFileSync(gsap, target);
  }
  const indexPath = path.join(project, 'index.html');
  const html = fs.readFileSync(indexPath, 'utf8');
  // Only the master, picture and sound tracks run for the entire film.
  const stamped = html.replace(/<(?:main|section|audio)\b[^>]*>/g, tag =>
    /\bid="(?:film|picture|sound)"/.test(tag) ? tag.replace(/\bdata-duration="[^"]+"/, 'data-duration="' + film.duration + '"') : tag);
  if (html !== stamped) fs.writeFileSync(indexPath, stamped);
  fs.writeFileSync(path.join(project, 'film-data.js'), 'window.LAUNCH_FILM = ' + JSON.stringify(film, null, 2) + ';\n');
  if (reuseMix) {
    const master = path.join(project, localFile(project, 'assets/mix.wav'));
    const mix = probeFile(master);
    const length = Number(mix.format.duration);
    if (!mix.streams.some(stream => stream.codec_type === 'audio' && stream.channels === 2) ||
        !Number.isFinite(length) || Math.abs(length - film.duration) > 1 / 24) {
      throw Error('The saved stereo master must span film.duration. Regenerate it or replace assets/mix.wav.');
    }
  } else run(process.execPath, [path.join(toolDir, 'make-audio.mjs'), project], project);
}

function zipClass(project, cli) {
  for (const base of [path.join(project, 'package.json'), cli]) {
    const require = createRequire(base);
    try { return require('adm-zip'); }
    catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  }
  throw Error('Install the project dependencies to enable editable ZIP export.');
}

function sourceZip(project, film, zipPath, Zip) {
  const zip = new Zip();
  const names = new Set();
  function add(name) { names.add(localFile(project, name)); }
  function tree(dir) {
    for (const child of fs.readdirSync(path.join(project, dir), {withFileTypes: true})) {
      if (child.name.startsWith('.') || ['node_modules', 'exports'].includes(child.name)) continue;
      const name = path.join(dir, child.name);
      if (child.isDirectory()) tree(name);
      else add(name);
    }
  }
  for (const name of ['index.html', 'film.css', 'film.js', 'film.json', 'film-data.js', 'package.json']) add(name);
  for (const name of ['package-lock.json', 'hyperframes.json', 'capture.json', 'README.md',
    'audio-work/voice.wav', 'audio-work/music.wav', 'audio-work/clicks.wav']) {
    if (fs.existsSync(path.join(project, name))) add(name);
  }
  for (const name of ['assets', 'tools']) tree(name);
  for (const beat of film.beats) if (beat.screen) add(beat.screen);
  for (const state of film.states || []) add(state.src);
  for (const cue of film.narration || []) if (cue.file) add(cue.file);
  if (film.audio?.musicFile) add(film.audio.musicFile);
  for (const name of film.sourceFiles || []) add(name);
  for (const name of [...names].sort()) zip.addFile(name, fs.readFileSync(path.join(project, name)));
  zip.writeZip(zipPath);
}

function probeFile(file) {
  const probe = process.env.FFPROBE_PATH || 'ffprobe';
  return JSON.parse(execFileSync(probe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {encoding: 'utf8', windowsHide: true}));
}

function verify(movie, duration) {
  const report = probeFile(movie);
  const video = report.streams.find(s => s.codec_type === 'video');
  const audio = report.streams.find(s => s.codec_type === 'audio');
  const frames = Math.round(duration * 24);
  const [num, den] = String(video?.avg_frame_rate || '').split('/').map(Number);
  if (video?.codec_name !== 'h264' || video.width !== 1600 || video.height !== 900 || num / den !== 24 ||
      !Number.isFinite(Number(video.nb_frames)) || Math.abs(Number(video.nb_frames) - frames) > 1) throw Error('Unexpected video format, frame rate or frame count.');
  if (audio?.codec_name !== 'aac' || audio.channels !== 2 || !Number.isFinite(Number(audio.duration)) ||
      Math.abs(Number(audio.duration) - duration) > 0.1 || Math.abs(Number(report.format.duration) - duration) > 0.1) {
    throw Error('Expected stereo AAC audio spanning the entire film.');
  }
  console.log('Verified', video.width + '×' + video.height, video.nb_frames + ' frames, stereo AAC,', report.format.duration + ' s.');
}

function render(project, film, reuseMix) {
  const cli = runtimeFile(project, 'LAUNCH_HYPERFRAMES_CLI', 'hyperframes/bin/hyperframes.mjs');
  const Zip = zipClass(project, cli);
  prepare(project, film, reuseMix);
  const output = path.join(project, 'exports');
  fs.mkdirSync(output, {recursive: true});
  const work = fs.mkdtempSync(path.join(output, '.launch-'));
  const movie = path.join(work, 'product-launch.mp4');
  const archive = path.join(work, 'product-launch-source.zip');
  try {
    const renderArgs = [cli, 'render', '--fps', '24', '--quality', 'delivery', '--workers', '1', '--output', movie];
    if (process.platform === 'win32' && os.totalmem() <= 8 * 1024 ** 3) {
      console.log('Low-memory Windows render: limiting Chromium and the encoder to two logical processors.');
      run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned', '-File', path.join(toolDir, 'render-small-windows.ps1'),
        process.execPath, ...renderArgs], project);
    } else {
      run(process.execPath, renderArgs, project);
    }
    verify(movie, film.duration);
    sourceZip(project, film, archive, Zip);
    for (const file of [movie, archive]) fs.renameSync(file, path.join(output, path.basename(file)));
    console.log('Delivery files:', path.join(output, 'product-launch.mp4'), path.join(output, 'product-launch-source.zip'));
  } finally {
    // Clean only the unique temporary directory allocated above.
    fs.rmSync(work, {recursive: true, force: true});
  }
}

try {
  const [command, dir, ...options] = process.argv.slice(2);
  const allowed = command === 'init' ? ['--long-form'] : ['--reuse-mix', '--reuse-audio'];
  if (!['init', 'prepare', 'render'].includes(command) || !dir || options.some(o => !allowed.includes(o))) throw Error(usage);
  const project = path.resolve(dir);
  if (command === 'init') init(project, options.includes('--long-form'));
  else {
    const film = readFilm(project);
    const reuseMix = options.length > 0;
    if (command === 'prepare') prepare(project, film, reuseMix);
    else render(project, film, reuseMix);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
