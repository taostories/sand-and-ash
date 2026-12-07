"use strict";

function wipePaper({tools, message, ready, state, save}) {
  const page = document.createElement("button");
  page.className = "prescription";
  page.setAttribute("aria-label","拂去浮砂，读莉娜的药方");
  const dust = document.createElement("canvas");
  dust.width = 480; dust.height = 220;
  page.prepend(propImage("doctorNote")); page.append(dust); tools.append(page);
  const ctx = dust.getContext("2d",{willReadFrequently:true});
  ctx.fillStyle = "#927961"; ctx.fillRect(0,0,480,220);
  for (let i=0;i<9500;i++) {
    ctx.fillStyle = i%2 ? "#ccae865c" : "#5c4e433d";
    ctx.fillRect(Math.random()*480,Math.random()*220,2,2);
  }
  ctx.globalCompositeOperation = "destination-out";
  // Leave the upper margin legible so the player can identify the paper before wiping.
  const margin=ctx.createLinearGradient(0,0,0,92);
  margin.addColorStop(0,"rgba(0,0,0,1)"); margin.addColorStop(.65,"rgba(0,0,0,.9)"); margin.addColorStop(1,"rgba(0,0,0,0)");
  ctx.fillStyle=margin;ctx.fillRect(0,0,480,92);
  const initial=ctx.getImageData(0,0,480,220).data;
  let initiallyClear=0;
  for(let i=3;i<initial.length;i+=16) if(initial[i]<128)initiallyClear++;
  ctx.lineWidth=58; ctx.lineCap="round";
  let last=null, revealed=false;
  function wipe(e) {
    if (revealed || !page.hasPointerCapture(e.pointerId)) return;
    const box=dust.getBoundingClientRect();
    const x=(e.clientX-box.left)*480/box.width, y=(e.clientY-box.top)*220/box.height;
    ctx.beginPath(); ctx.moveTo(last?.x ?? x-1,last?.y ?? y); ctx.lineTo(x,y); ctx.stroke();
    last={x,y};
  }
  const finish = () => {
    if (revealed) return;
    revealed=true; dust.style.opacity="0"; message("纸角上，是莉娜的名字。");
    state.readable=true; save(); ready("药方上的砂拂净了。纸角写着莉娜。","折好药方");

  };
  if (state.readable) finish();
  page.onpointerdown=e=>{last=null;page.setPointerCapture(e.pointerId);wipe(e);};
  page.onpointermove=wipe;
  page.onpointerup=()=>{
    const pixels=ctx.getImageData(0,0,480,220).data;
    let clear=0;
    for(let i=3;i<pixels.length;i+=16) if(pixels[i]<128)clear++;
    if(clear-initiallyClear>pixels.length/16*.24)finish();
    else message("字迹渐渐显出来了，再拂过纸面。");
    last=null;
  };
  page.onclick=e=>{if(e.detail===0)finish();};
}

function openingGesture({tools,complete,signal}, mode) {
  const door=mode==="door";
  const frame=document.createElement("div");
  frame.className="opening-frame "+mode;
  const leaf=document.createElement("button");
  leaf.className="opening-leaf"; leaf.textContent=door?"向右推门　→":"向上抬窗　↑";
  let second;
  if (door) {
    leaf.textContent=""; leaf.setAttribute("aria-label","推开双扇木门");
    leaf.append(propImage("door"));
    second=document.createElement("span");
    second.className="gate-other";second.append(propImage("door"));second.setAttribute("aria-hidden","true");
    frame.append(second);
  } else {
    leaf.setAttribute("aria-label","向上抬窗"); leaf.replaceChildren(propImage("window"));
  }
  frame.append(leaf); tools.append(frame);
  if (door) {
    const guide=document.createElement("span");
    guide.className="door-guide";guide.setAttribute("aria-hidden","true");
    guide.innerHTML='<i></i><b>→</b>';
    frame.append(guide);
  }
  let start=null, progress=0, opened=false;
  function reveal(value) {
    progress=Math.max(0,Math.min(1,value));
    leaf.style.transform=door ? "rotateY("+(82*progress)+"deg)" : "translateY("+(-98*progress)+"%)";
    if(second)second.style.transform="rotateY("+(-82*progress)+"deg)";
  }
  function finish() {
    if(opened)return;
    opened=true;frame.classList.add("pushing"); reveal(1);
    const timer=setTimeout(()=>complete(door?"推开补给站的门，闻到了面粉和烟草味。":"窗扇抬起，河湾露在晨光里。"),460);
    signal.addEventListener("abort",()=>clearTimeout(timer),{once:true});
  }
  const surface=door?frame:leaf;
  surface.onpointerdown=e=>{
    if(opened || !e.isPrimary || e.button!==0)return;
    frame.classList.add("pushing");
    surface.setPointerCapture(e.pointerId);start=door?e.clientX:e.clientY;
  };
  surface.onpointermove=e=>{
    if(start===null || opened)return;
    const box=frame.getBoundingClientRect();
    reveal(door?(e.clientX-start)/(box.width*.50):(start-e.clientY)/(box.height*.62));
  };
  surface.onpointerup=e=>{if(!e.isPrimary||start===null)return;start=null;if(progress>.72)finish();else {reveal(0);frame.classList.remove("pushing");}};
  surface.onpointercancel=()=>{start=null;if(!opened){reveal(0);frame.classList.remove("pushing");}};
  leaf.onclick=e=>{if(e.detail===0)finish();};
}
function openDoor(activity) { openingGesture(activity,"door"); }
function openWindow(activity) { openingGesture(activity,"window"); }


