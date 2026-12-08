"use strict";

const score = (() => {
  const preference = "sand-and-ash.music";
  let enabled = true;
  try { enabled = localStorage.getItem(preference) !== "off"; } catch {}
  let cue = "启程";
  let level = .46;
  let frame = 0;
  const tracks = new Map();
  const buttons = document.querySelectorAll("[data-music]");

  function labels() {
    for (const button of buttons) {
      button.textContent = !enabled ? "开启配乐" : "关闭配乐";
      button.setAttribute("aria-pressed", String(enabled));
    }
  }
  function mix() {
    const now = performance.now();
    let moving = false;
    for (const [name, track] of tracks) {
      const progress = Math.min(1, (now - track.start) / track.duration);
      track.audio.volume = track.from + (track.to - track.from) * progress;
      if (progress < 1) moving = true;
      else if (!track.to) {
        track.audio.pause();
        if (name !== cue) track.audio.currentTime = 0;
      }
    }
    frame = moving ? requestAnimationFrame(mix) : 0;
  }
  function sync(duration = 900) {
    if (enabled && !document.hidden && !tracks.has(cue)) {
      const audio = new Audio();
      audio.preload = "none";
      audio.src = "音乐/" + cue + ".ogg?v=1208-tent";
      audio.loop = true;
      audio.volume = 0;
      tracks.set(cue, {audio});
    }
    for (const [name, track] of tracks) {
      const target = name === cue && enabled && !document.hidden ? level : 0;
      if (target && track.audio.paused) track.audio.play().catch(() => {});
      if (track.to === target) continue;
      Object.assign(track, {start:performance.now(), from:track.audio.volume, to:target, duration});
    }
    if (!frame) mix();
  }
  function activate(event) {
    if (!event.isTrusted || event.target.closest?.("[data-music]")) return;
    if (enabled && tracks.get(cue)?.audio.paused) sync();
  }
  document.addEventListener("click", activate, true);
  document.addEventListener("keydown", event => {
    if (["Enter"," ","ArrowRight","ArrowLeft","ArrowUp","ArrowDown"].includes(event.key)) activate(event);
  }, true);
  for (const button of buttons) button.onclick = () => {
    enabled = !enabled;
    try { localStorage.setItem(preference, enabled ? "on" : "off"); } catch {}
    labels();
    sync();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) for (const track of tracks.values()) {
      track.audio.pause();
      track.audio.volume = 0;
      track.to = undefined;
    }
    sync();
  });
  labels();
  document.addEventListener("DOMContentLoaded", () => sync(), {once:true});
  return {get enabled() { return enabled; }, set(name, volume = .46) {
    if (name === cue && volume === level) return;
    const duration = volume === 0 ? 120 : name === cue ? 900 : 3200;
    cue = name;
    level = volume;
    sync(duration);
  }};
})();
