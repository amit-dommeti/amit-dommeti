import { analyze, KeyGate } from "./lib/analysis.mjs";
import { draw, icon, peaks, sleeve } from "./lib/graphics.mjs";
import { loops, makeLoop } from "./lib/loops.mjs";
import { scaleLabels, scaleNote, shortcuts } from "./lib/notes.mjs";

const rate = 22050;
const degrees = [0, 2, 4, 7];
const cache = new Map();

// Use Settle's three-window lock. BPM controls timing only. A missing lock
// should never silently fall back to the expected key in the loop metadata.
export function detectPads(samples, sampleRate) {
  const gate = new KeyGate();
  const width = sampleRate * 3;
  if (samples.length < 3 * width) return null;
  for (let start = 0; start < 3 * width; start += width) {
    gate.push(analyze(samples.subarray(start, start + width), sampleRate));
  }
  if (!gate.locked) return null;
  const labels = scaleLabels(gate.locked);
  return {
    key: labels[0] + " " + gate.locked.mode,
    pads: degrees.map((i) => ({
      label: labels[i],
      shortcut: shortcuts[i],
      note: scaleNote(gate.locked, i),
    })),
  };
}

function pluck(note, seconds) {
  const step = (2 * Math.PI * 440 * 2 ** ((note - 69) / 12)) / rate;
  const pcm = new Float32Array(Math.round(rate * seconds));
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate;
    const env = Math.min(1, 200 * t, (seconds - t) * 22) * Math.exp(-3.8 * t);
    pcm[i] = 0.24 * env * (Math.sin(step * i) + 0.23 * Math.sin(2 * step * i));
  }
  return pcm;
}

// Render two bars ahead of time. The audio clock drives both the backing
// track and the four notes, even if the browser delays an animation frame.
export function preview(index) {
  if (cache.has(index)) return cache.get(index);
  const { name, bpm } = loops[index];
  const samples = makeLoop(index, rate);
  const detected = detectPads(samples, rate);
  if (!detected) throw Error("No stable key detected.");
  const beat = 60 / bpm;
  const data = samples
    .slice(0, Math.round(8 * beat * rate))
    .map((v) => 0.43 * v);
  const waveform = peaks(data);
  const pads = detected.pads.map((pad, i) => {
    const start = Math.round((i + 2) * beat * rate);
    const tone = pluck(pad.note, (i === 3 ? 1.5 : 0.8) * beat);
    for (let j = 0; j < tone.length; j++) data[start + j] += tone[j];
    return {
      ...pad,
      tone,
      start: start / rate,
      end: (start + tone.length) / rate,
    };
  });
  for (let i = 0; i < rate / 4; i++)
    data[data.length - 1 - i] *= i / (rate / 4);
  const result = { name, bpm, key: detected.key, pads, data, waveform, rate };
  cache.set(index, result);
  return result;
}

export function instrument(container) {
  const panel = document.createElement("div");
  panel.className = "instrument";
  panel.innerHTML = `
    <div class="loop-select" role="group" aria-label="Choose a loop">
      ${loops.map(({ name }) => `<button type="button">${name}</button>`).join("")}
    </div>
    <div class="loop-meta">
      <div class="loop-art" aria-hidden="true"></div>
      <div class="loop-copy"><strong></strong><span></span></div>
      <b class="loop-key" aria-live="polite"></b>
    </div>
    <canvas class="loop-wave" aria-hidden="true"></canvas>
    <div class="loop-pads" role="group" aria-label="Play a note">
      ${degrees.map(() => '<button type="button" class="loop-pad"><kbd></kbd><strong></strong></button>').join("")}
    </div>
    <button type="button" class="loop-play"></button>
    <span class="loop-error" role="alert" hidden></span>`;
  container.replaceChildren(panel);
  const $ = (selector) => panel.querySelector(selector);
  const buttons = [...$(".loop-select").children];
  const pads = [...$(".loop-pads").children];
  const canvas = $(".loop-wave");
  const play = $(".loop-play");
  const error = $(".loop-error");
  const voices = new Map();
  let ctx,
    track,
    phrase,
    frame,
    disposed = false;
  let generation = 0;

  function setPlaying(active) {
    play.setAttribute("aria-pressed", String(active));
    play.innerHTML =
      icon(active ? "stop" : "play", 17) +
      `<span>${active ? "Stop" : "Play phrase"}</span>`;
  }
  function paint() {
    if (!track || disposed) return;
    const t = phrase ? Math.max(0, ctx.currentTime - phrase.started) : 0;
    draw(canvas, track.waveform, (t * rate) / track.data.length);
    pads.forEach((button, i) => {
      const pad = track.pads[i];
      const lit = (phrase && t >= pad.start && t < pad.end) || voices.has(i);
      button.classList.toggle("active", !!lit);
    });
  }
  function animate() {
    paint();
    if (phrase) frame = requestAnimationFrame(animate);
  }
  function stop() {
    generation++;
    cancelAnimationFrame(frame);
    for (const source of voices.values()) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    voices.clear();
    phrase = null;
    setPlaying(false);
    paint();
  }
  async function sound(index) {
    if (!track || disposed) return;
    const full = index === -1;
    if (full && play.getAttribute("aria-pressed") === "true") return stop();
    if (full) setPlaying(true);
    const current = generation;
    error.hidden = true;
    try {
      ctx ??= new AudioContext();
      if (ctx.state !== "running") await ctx.resume();
      if (current !== generation) return;
      const pcm = full ? track.data : track.pads[index].tone;
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, pcm.length, rate);
      source.buffer.copyToChannel(pcm, 0);
      source.connect(ctx.destination);
      voices.get(index)?.stop();
      voices.set(index, source);
      source.onended = () => {
        source.disconnect();
        if (voices.get(index) !== source) return;
        voices.delete(index);
        if (full) {
          cancelAnimationFrame(frame);
          phrase = null;
          setPlaying(false);
        }
        paint();
      };
      const started = ctx.currentTime;
      source.start(started);
      if (full) {
        phrase = { started };
        animate();
      } else paint();
    } catch {
      if (current !== generation) return;
      stop();
      error.hidden = false;
      error.textContent = "Audio unavailable. Check your output and try again.";
    }
  }
  function choose(index) {
    stop();
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(index === i)),
    );
    $(".loop-art").innerHTML = sleeve(index);
    $(".loop-copy strong").textContent = loops[index].name;
    $(".loop-copy span").textContent = loops[index].bpm + " BPM";
    try {
      track = preview(index);
      error.hidden = true;
    } catch {
      track = null;
      error.hidden = false;
      error.textContent = "No stable key. Try the other loop.";
      canvas.width = canvas.width;
    }
    $(".loop-key").textContent = track?.key ?? "Listening";
    play.disabled = !track;
    pads.forEach((button, i) => {
      const pad = track?.pads[i];
      button.disabled = !track;
      button.querySelector("kbd").textContent = shortcuts[degrees[i]];
      button.querySelector("strong").textContent = pad?.label ?? "–";
      if (pad) button.setAttribute("aria-keyshortcuts", pad.shortcut);
    });
    paint();
  }
  const controller = new AbortController();
  const options = { signal: controller.signal };
  buttons.forEach((b, i) =>
    b.addEventListener("click", () => choose(i), options),
  );
  pads.forEach((b, i) => b.addEventListener("click", () => sound(i), options));
  play.addEventListener("click", () => sound(-1), options);
  window.addEventListener(
    "keydown",
    (event) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.target.isContentEditable ||
        event.target.closest?.("input, textarea, select, dialog") ||
        document.querySelector("dialog[open]")
      )
        return;
      const index = track?.pads.findIndex(
        (pad) => pad.shortcut === event.key.toUpperCase(),
      );
      if (index >= 0) sound(index);
      if (event.key === "Escape") stop();
    },
    options,
  );
  window.addEventListener("blur", stop, options);
  window.addEventListener("pagehide", stop, options);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) stop();
    },
    options,
  );
  const observer = new ResizeObserver(paint);
  observer.observe(canvas);
  choose(0);
  return () => {
    if (disposed) return;
    disposed = true;
    controller.abort();
    observer.disconnect();
    stop();
    ctx?.close().catch(() => {});
    panel.remove();
  };
}
