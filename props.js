"use strict";

// Each decoded crop is shared by the DOM controls and Canvas games.
const propCache = new Map();
const atlasCache = new Map();
function loadProp(name) {
  if (!propCache.has(name)) {
    const [sheet, x, y, w, h] = propFrames[name];
    if (!atlasCache.has(sheet)) {
      const image = new Image();
      image.src = "道具/" + sheet + ".webp";
      atlasCache.set(sheet, image.decode().then(() => image));
    }
    const crop = document.createElement("canvas");
    crop.width = w; crop.height = h;
    const ready = atlasCache.get(sheet).then(image => {
      crop.getContext("2d").drawImage(image, x,y,w,h, 0,0,w,h);
      return crop;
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
  ready.then(() => node.getContext("2d").drawImage(crop,0,0));
  return node;
}
function paintProp(ctx,name,x,y,width,height) {
  ctx.drawImage(loadProp(name).crop,x,y,width,height);
}
