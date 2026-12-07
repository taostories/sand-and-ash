"use strict";
const titlePage = document.getElementById("cover");
const coverTitle = titlePage.querySelector("h1");
const titleInk = coverTitle.querySelector("img");
const sandCanvas = titlePage.querySelector(".fold-sand");
const stillCover = matchMedia("(prefers-reduced-motion: reduce)");
for (const portrait of titlePage.querySelectorAll(".cover-art img")) {
  function recover() {
    if (portrait.naturalWidth || titlePage.hidden || portrait.dataset.recovering) return;
    portrait.dataset.recovering = "true";
    const path = devicePixelRatio > 1 ? portrait.getAttribute("srcset").split(" ")[0] : portrait.getAttribute("src");
    loadArt(path).then(image => {
      if (!portrait.naturalWidth) {
        portrait.removeAttribute("srcset");
        portrait.src = image.src;
      }
    }).catch(() => {}).finally(() => { delete portrait.dataset.recovering; });
  }
  portrait.addEventListener("error", recover);
  setTimeout(recover, 5000);
}
let sandFrame;
function gatherSand() {
  cancelAnimationFrame(sandFrame);
  if (titlePage.hidden || document.hidden || stillCover.matches || !titleInk.naturalWidth) return;
  const width = Math.round(coverTitle.offsetWidth), height = Math.round(coverTitle.offsetHeight);
  const sample = document.createElement("canvas");
  sample.width = width; sample.height = height;
  const pen = sample.getContext("2d");
  pen.drawImage(titleInk,0,0,width,height);
  let pixels;
  try { pixels=pen.getImageData(0,0,width,height).data; }
  catch { return; } // Local file viewers can block canvas pixel access.
  const dust = [];
  const sheetWidth = titlePage.clientWidth, sheetHeight = titlePage.clientHeight;
  const left = (sheetWidth-width)/2, top = (sheetHeight-height)/2;
  for (let y=1;y<height;y+=2) for (let x=1;x<width;x+=2) {
    const offset=(y*width+x)*4;
    if (pixels[offset+3]<=145 || Math.random()>=.48) continue;
    const foldX = (x<width/2 ? .155 : .854)*sheetWidth;
    dust.push({x:left+x,y:top+y,color:"rgb("+pixels.slice(offset,offset+3).join(",")+")",startX:foldX+Math.random()*5,startY:sheetHeight*(.45+Math.random()*.045),delay:Math.random()*.2});
  }
  const scale = Math.min(devicePixelRatio,2);
  sandCanvas.width = Math.round(sheetWidth*scale); sandCanvas.height = Math.round(sheetHeight*scale);
  const ctx = sandCanvas.getContext("2d");
  ctx.scale(scale,scale);
  const start = performance.now();
  function frame(now) {
    const t = Math.min(1,(now-start)/1650);
    ctx.clearRect(0,0,sheetWidth,sheetHeight);
    for (const p of dust) {
      const k = Math.pow(1-Math.min(1,Math.max(0,(t-p.delay)/.69)),2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0,Math.min(.86,t*10,(1-t)*8));
      ctx.fillRect(p.x+(p.startX-p.x)*k,p.y+(p.startY-p.y)*k+Math.sin(k*Math.PI)*height*.1,1.4,1.4);
    }
    const opacity = Math.max(.08,Math.min(1,(t-.42)/.5));
    titleInk.style.opacity=opacity;
    if(t<1) sandFrame=requestAnimationFrame(frame);
  }
  sandFrame=requestAnimationFrame(frame);
}
function updateCoverMotion() {
  cancelAnimationFrame(sandFrame);
  sandCanvas.width=sandCanvas.width;
  titleInk.style.removeProperty("opacity");
  if(!titlePage.hidden && !document.hidden && !titlePage.classList.contains("returning")) gatherSand();
}
new MutationObserver(updateCoverMotion).observe(titlePage,{attributes:true,attributeFilter:["hidden"]});
stillCover.addEventListener("change",updateCoverMotion);
document.addEventListener("visibilitychange",updateCoverMotion);
if (titleInk.complete) updateCoverMotion();
else titleInk.addEventListener("load",updateCoverMotion,{once:true});
const castCards = titlePage.querySelector(".cover-art");
const coverMotto = titlePage.querySelector(".epigraph p");
const cardLine = titlePage.querySelector(".card-line");
castCards.addEventListener("click",event => {
  const card = event.target.closest("button");
  if (!card) return;
  const select = card.getAttribute("aria-pressed") !== "true";
  for (const other of castCards.querySelectorAll("button")) {
    other.setAttribute("aria-pressed",String(select && other === card));
  }
  cardLine.textContent = select ? card.dataset.line : "";
  cardLine.hidden = !select;
  coverMotto.hidden = select;
});
const sandGrains = titlePage.querySelector(".cursor-sand").children;
let settleTimer;
let lastBrush = -Infinity;
function clearCursorSand() {
  clearTimeout(settleTimer);
  lastBrush = -Infinity;
  for (const grain of sandGrains) {
    for (const animation of grain.getAnimations()) animation.cancel();
  }
}
titlePage.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || stillCover.matches) return;
  const rect = titlePage.getBoundingClientRect();
  const x = event.clientX - rect.left + 6;
  const y = event.clientY - rect.top + 11;
  clearTimeout(settleTimer);
  if (event.timeStamp - lastBrush >= 240) {
    lastBrush = event.timeStamp;
    for (let i = 0; i < 2; i++) {
      const drift = i ? 5 : -6;
      sandGrains[i].animate([
        { transform:`translate(${x}px,${y}px)`, opacity:.95 },
        { transform:`translate(${x+drift}px,${y-4}px) rotate(35deg)`, opacity:1, offset:.35 },
        { transform:`translate(${x+drift*1.5}px,${y+5}px) rotate(65deg)`, opacity:0 }
      ], 230);
    }
  }
  settleTimer = setTimeout(() => {
    sandGrains[2].animate([
      { transform:`translate(${x}px,${y}px) rotate(-24deg) scaleX(.3)`, opacity:0 },
      { transform:`translate(${x+2}px,${y-3}px) rotate(12deg)`, opacity:1, offset:.32 },
      { transform:`translate(${x+4}px,${y+6}px) rotate(62deg) scaleX(.45)`, opacity:0 }
    ], 540);
  }, 230);
});
titlePage.addEventListener("pointerleave",clearCursorSand);
titlePage.addEventListener("pointerdown",clearCursorSand);
document.addEventListener("visibilitychange",clearCursorSand);
stillCover.addEventListener("change",clearCursorSand);
