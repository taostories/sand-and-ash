"use strict";

async function loadArt(path) {
  function decode(url) {
    const image = new Image();
    image.alt = "";
    if (url.startsWith("https://raw.githubusercontent.com/")) image.crossOrigin = "anonymous";
    image.src = url;
    return image.decode().then(() => image);
  }
  if (location.protocol === "file:" || path.startsWith("data:")) return decode(path);
  if (!navigator.onLine) await new Promise(resolve => window.addEventListener("online", resolve, {once:true}));
  const primary = decode(path);
  let timer;
  const backup = new Promise((resolve, reject) => {
    let started = false;
    function retry() {
      if (started) return;
      started = true;
      clearTimeout(timer);
      const url = location.hostname === "taostories.github.io"
        ? "https://raw.githubusercontent.com/taostories/sand-and-ash/main/" + path
        : path + "?retry=1";
      decode(url).then(resolve, reject);
    }
    timer = setTimeout(retry, 5000);
    primary.catch(retry);
  });
  try { return await Promise.any([primary, backup]); }
  finally { clearTimeout(timer); }
}

// Each decoded crop is shared by the DOM controls and Canvas games.
const propCache = new Map();
const atlasCache = new Map();
function loadProp(name) {
  if (!propCache.has(name)) {
    const [sheet, x, y, w, h] = propFrames[name];
    if (!atlasCache.has(sheet)) {
      atlasCache.set(sheet, loadArt("道具/" + sheet + ".webp").catch(error => {
        atlasCache.delete(sheet);
        throw error;
      }));
    }
    const crop = document.createElement("canvas");
    crop.width = w; crop.height = h;
    const ready = atlasCache.get(sheet).then(image => {
      crop.getContext("2d").drawImage(image, x,y,w,h, 0,0,w,h);
      return crop;
    }).catch(error => {
      propCache.delete(name);
      throw error;
    });
    propCache.set(name, {crop, ready});
  }
  return propCache.get(name);
}
function propImage(name) {
  const {crop, ready} = loadProp(name);
  const node = document.createElement("canvas");
  node.className = "prop-art"; node.setAttribute("aria-hidden", "true");
  node.width = crop.width; node.height = crop.height;
  ready.then(() => node.getContext("2d").drawImage(crop,0,0)).catch(() => {});
  return node;
}
function paintProp(ctx,name,x,y,width,height) {
  ctx.drawImage(loadProp(name).crop,x,y,width,height);
}
