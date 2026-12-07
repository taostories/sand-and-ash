"use strict";

// Logical coordinates stay fixed so touch and keyboard play use the same level geometry.
function arcadeStage({tools,signal}, description) {
  const canvas=document.createElement("canvas");
  canvas.width=900; canvas.height=430; canvas.className="arcade-stage";
  canvas.tabIndex=0; canvas.autofocus=true; canvas.setAttribute("aria-label",description);
  const controls=document.createElement("div");controls.className="arcade-controls";
  tools.append(canvas,controls);
  const ctx=canvas.getContext("2d");
  function control(label,press,release) {
    const b=document.createElement("button");b.textContent=label;controls.append(b);
    if(release){
      b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press();};
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=release;
      b.onclick=e=>{if(e.detail===0){press();setTimeout(release,120);}};
    }else b.onclick=press;
    return b;
  }
  function loop(step) {
    let previous=performance.now(), frame;
    function tick(now){
      if(signal.aborted)return;
      if(!document.hidden)step(Math.min(.04,(now-previous)/1000));
      previous=now;frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
    signal.addEventListener("abort",()=>cancelAnimationFrame(frame),{once:true});
  }
  function hud(text){ctx.fillStyle="#fff0cb";ctx.font="bold 21px 'Microsoft YaHei',sans-serif";ctx.textAlign="left";ctx.fillText(text,25,34);}
  function key(handler){
    document.addEventListener("keydown",e=>{
      if(!el("activity").open||e.altKey||e.ctrlKey||e.metaKey||e.key==="Escape")return;
      if(handler(e))e.preventDefault();
    },{signal});
  }
  return {canvas,ctx,controls,control,loop,hud,key};
}

function fitArcadeCanvas(canvas,ctx,signal,redraw) {
  const resize = new ResizeObserver(([entry]) => {
    const {width,height}=entry.contentRect;
    if (!width || !height) return;
    canvas.width=Math.max(1,Math.round(width*window.devicePixelRatio));
    canvas.height=Math.max(1,Math.round(height*window.devicePixelRatio));
    ctx.setTransform(canvas.width/900,0,0,canvas.height/430,0,0);
    ctx.imageSmoothingQuality="high";
    redraw?.();
  });
  resize.observe(canvas);
  signal.addEventListener("abort",()=>resize.disconnect(),{once:true});
}

function miner(ctx,x,feet,frame,height,facing) {
  const width=height*180/256;
  ctx.save();ctx.translate(x,feet);ctx.scale(facing,1);
  paintProp(ctx,frame,-width/2,-height,width,height);
  ctx.restore();
}

const storageRooms=[
  ["########","#   .  #","#  $   #","# @  $ #","#  .   #","########"],
  ["#########","#  . .  #","# #  #  #","#  $$   #","#    $ .#","# @     #","#########"],
  ["#########","# .  .  #","# #  #  #","# $ $   #","#   $# .#","# @     #","#########"]
];
function warehouse(api){
  const {state,save,message,ready}=api;
  const {ctx,hud,control,key,canvas}=arcadeStage(api,"点空地走过去，点身边木箱推一格。方向键移动，Z 撤步。");
  let undo=[],done=false,facing=1;
  let walkTimer;
  const stopWalk=()=>clearTimeout(walkTimer);
  api.signal.addEventListener("abort",stopWalk,{once:true});
  function boardLayout(){
    const rows=storageRooms[state.room||0], width=rows[0].length;
    const unit=Math.min(60,350/rows.length);
    return {rows,width,unit,ox:(900-width*unit)/2,oy:58};
  }
  function loadRoom(){
    stopWalk();
    const rows=storageRooms[state.room||0], map=rows.join("");
    state.worker=map.indexOf("@");state.boxes=Array.from(map,(c,i)=>c==="$"?i:-1).filter(i=>i>=0);
    state.steps=0;undo=[];done=false;
  }
  if(!state.boxes)loadRoom();
  Promise.all(["crate","morosIdle","morosWalk"].map(id=>loadProp(id).ready)).then(()=>{ if(!api.signal.aborted) draw(); });
  function draw(){
    const {rows,width,unit,ox,oy}=boardLayout(), map=rows.join("");
    ctx.clearRect(0,0,900,430);
    let placed=0;
    Array.from(map).forEach((c,i)=>{
      const x=ox+i%width*unit,y=oy+Math.floor(i/width)*unit;
      ctx.fillStyle=c==="#"?"#3e4b4a":(i+Math.floor(i/width))%2?"#615448":"#67594b";
      ctx.fillRect(x+1,y+1,unit-2,unit-2);
      if(c==="#"){ctx.fillStyle="#84908a";ctx.fillRect(x+1,y+1,unit-2,4);}
      const hasBox=state.boxes.includes(i);
      if(c==="."){ctx.strokeStyle=hasBox?"#a7d5bf":"#f1d38d";ctx.lineWidth=3;ctx.strokeRect(x+3,y+3,unit-6,unit-6);}
      if(hasBox){
        if(c===".")placed++;
        paintProp(ctx,"crate",x+4,y+3,unit-8,unit-7);
      }
      if(i===state.worker)miner(ctx,x+unit/2,y+unit-2,state.steps%2?"morosWalk":"morosIdle",unit,facing);
    });
    hud("货仓 "+((state.room||0)+1)+" / 3     归位 "+placed+" / "+state.boxes.length+"     "+(state.steps||0)+" 步");
    done=placed===state.boxes.length;
    next.hidden=!done||state.room===2;
    if(done && state.room===2)ready("河岸卸货。三间仓库的木箱全部归位。","关上仓门");
    back.disabled=!undo.length;message(done?"箱底对正了地上的铜框。":"绕到木箱背后推。靠住墙角的木箱可以撤步救回来。");
  }
  function move(dx,dy){
    if(done)return;
    const rows=storageRooms[state.room||0],map=rows.join(""),step=dy*rows[0].length+dx;
    const to=state.worker+step, box=state.boxes.indexOf(to);
    if(map[to]==="#" || (box>=0 && (map[to+step]==="#"||state.boxes.includes(to+step))))return;
    undo.push([state.worker,[...state.boxes]]);if(undo.length>180)undo.shift();
    if(box>=0)state.boxes[box]+=step;
    if(dx)facing=dx;
    state.worker=to;state.steps++;save();draw();
  }
  const moves={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0]};
  function manualMove(dx,dy){stopWalk();move(dx,dy);}
  ["←","↑","↓","→"].forEach((label,i)=>control(label,()=>manualMove(...Object.values(moves)[i])));
  const back=control("撤步",()=>{stopWalk();if(!undo.length)return;[state.worker,state.boxes]=undo.pop();state.steps--;el("activityFinish").hidden=true;save();draw();});
  control("重置本仓",()=>{loadRoom();el("activityFinish").hidden=true;save();draw();});
  const next=control("下一间货仓",()=>{state.room=(state.room||0)+1;loadRoom();save();draw();});
  key(e=>{if(moves[e.key]){manualMove(...moves[e.key]);return true;}if(e.key.toLowerCase()==="z"){back.click();return true;}});
  function clickTile(event){
    if(done)return;
    const {rows,width,unit,ox,oy}=boardLayout(), rect=canvas.getBoundingClientRect();
    const col=Math.floor(((event.clientX-rect.left-canvas.clientLeft)*900/canvas.clientWidth-ox)/unit);
    const row=Math.floor(((event.clientY-rect.top-canvas.clientTop)*430/canvas.clientHeight-oy)/unit);
    if(!rows[row]?.[col] || rows[row][col]==="#")return;
    const target=row*width+col;
    if(state.boxes.includes(target)){
      const dx=col-state.worker%width, dy=row-Math.floor(state.worker/width);
      if(Math.abs(dx)+Math.abs(dy)!==1){message("先点木箱旁的空地，站好方向再推。");return;}
      move(dx,dy);
      if(state.worker!==target)message("这边被挡住了，换一侧推。");
      return;
    }
    const queue=[state.worker], previous=new Map([[state.worker,null]]), map=rows.join("");
    for(let i=0;i<queue.length && !previous.has(target);i++){
      for(const step of [-1,1,-width,width]){
        const cell=queue[i]+step;
        if(map[cell]==="#" || state.boxes.includes(cell) || previous.has(cell))continue;
        previous.set(cell,queue[i]);queue.push(cell);
      }
    }
    if(!previous.has(target)){message("路被挡住了。");return;}
    const route=[];
    for(let cell=target;cell!==state.worker;cell=previous.get(cell))route.push(cell);
    function walk(){
      if(!route.length)return;
      const step=route.pop()-state.worker;
      move(Math.abs(step)===1?step:0,Math.abs(step)===width?step/width:0);
      if(route.length)walkTimer=setTimeout(walk,90);
    }
    walk();
  }
  let press;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    stopWalk();press=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{press=null;};
  canvas.onpointerup=e=>{
    if(!press || !e.isPrimary)return;
    const dx=e.clientX-press[0],dy=e.clientY-press[1];press=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))>15)move(...(Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)]));
    else clickTile(e);
  };
  fitArcadeCanvas(canvas,ctx,api.signal,draw);
  draw();
}

function washPan(api) {
  const {state, save, message, ready, signal} = api;
  const {ctx, canvas, control, key, loop, hud} = arcadeStage(api, "转动淘砂盘，把浅砂对准下方盘口，引水冲走。");
  const beds = ["岸边细砂", "回水夹砂"];
  state.bed = state.bed > 0 ? 1 : 0;
  // Keep the original final round’s layout and current strength.
  const difficulty = () => state.bed * 2;
  const held = new Set();
  let grains, angle, current, ended;
  const keys = {ArrowLeft: "left", ArrowRight: "right", Space: "wash"};

  function clearInput() { held.clear(); }
  function hold(label, action) {
    control(label, () => held.add(action), () => held.delete(action));
  }
  hold("↶ 左转", "left");
  hold("按住引水", "wash");
  hold("右转 ↷", "right");
  control("重淘这盘", reset);
  const next = control("换下一盘", () => { state.bed++; save(); reset(); });
  key(e => {
    const action = keys[e.code];
    if (!action || (e.code === "Space" && e.target.tagName === "BUTTON")) return false;
    held.add(action);
    return true;
  });
  document.addEventListener("keyup", e => held.delete(keys[e.code]), {signal});
  window.addEventListener("blur", clearInput, {signal});
  document.addEventListener("visibilitychange", clearInput, {signal});

  function reset() {
    clearInput(); angle = 0; current = 0; ended = false;
    next.hidden = true; el("activityFinish").hidden = true;
    const count = 4 + difficulty();
    grains = [];
    for (let i = 0; i < count; i++) {
      const sector = i * Math.PI * 2 / count + .22 * difficulty();
      for (let j = 0; j < 4; j++) {
        grains.push({a: sector + (j - 1.5) * .12, r: .48 + ((j + i) % 4) * .09, heavy: false});
      }
      grains.push({a: sector + .04, r: .68 + (i % 2) * .10, heavy: true});
    }
    message("盘口在下方。短冲几次，松手让贴近边缘的黑砂沉回去。");
    canvas.focus();
  }
  function ellipse(x,y,rx,ry,fill) {
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2); ctx.fillStyle=fill; ctx.fill();
  }
  reset();
  loop(dt => {
    const turn = Number(held.has("right")) - Number(held.has("left"));
    const washing = !ended && held.has("wash");
    if (!ended) angle += turn * dt * 1.95;
    current += ((washing ? 1 : 0) - current) * Math.min(1, dt * 8);
    for (const g of grains) {
      if (g.lost || ended) continue;
      const distance = Math.acos(Math.min(1, Math.max(-1, Math.cos(g.a + angle))));
      const stream = Math.max(0, 1 - distance / (.85 - .08 * difficulty()));
      const drift = current * stream * (g.heavy ? .25 + .063 * difficulty() : .62 - .055 * difficulty());
      const settling = (1 - current * stream) * (g.heavy ? .52 : .018);
      g.r = Math.max(g.heavy ? .46 : .39, g.r + dt * (drift - settling));
      if (g.r >= 1) g.lost = true;
    }
    const light = grains.filter(g => !g.heavy && !g.lost).length;
    const black = grains.filter(g => g.heavy && !g.lost).length;
    const minimum = 3 + difficulty();
    if (!ended && (black < minimum || light === 0)) {
      ended = true; clearInput();
      if (black < minimum) message("黑砂也被带出了盘口。重淘时缩短每次引水，等黑砂往回落再冲。");
      else {
        message("浅砂已洗净，盘底留下 " + black + " 撮黑砂。");
        if (state.bed < beds.length-1) next.hidden = false;
        else ready("浅水砂岸。莫罗斯淘过两盘河砂，学会了收水留住沉砂。", "收起淘盘");
      }
    }

    ctx.clearRect(0,0,900,430);
    ellipse(450,238,329,162,"#1d2829");
    ellipse(450,226,325,157,"#a58c65");
    ellipse(450,225,316,150,"#48473b");
    const basin = ctx.createRadialGradient(425,188,5,450,223,300);
    basin.addColorStop(0,"#8f9a82"); basin.addColorStop(.72,"#768e82"); basin.addColorStop(1,"#52706b");
    ellipse(450,221,305,141,basin);
    paintProp(ctx,"pan",125,68,650,310);
    for (let i=0;i<12;i++) {
      const a=angle+i*Math.PI/6;
      ctx.strokeStyle="#ccba92"; ctx.lineWidth=3; ctx.beginPath();
      ctx.moveTo(450+310*Math.sin(a),225+146*Math.cos(a));
      ctx.lineTo(450+318*Math.sin(a),225+151*Math.cos(a)); ctx.stroke();
    }
    ctx.fillStyle="rgba(174,237,227,"+(.09+current*.33)+")";
    ctx.beginPath(); ctx.moveTo(450,229); ctx.quadraticCurveTo(420,286,361,358);
    ctx.quadraticCurveTo(450,382+current*40,539,358); ctx.quadraticCurveTo(480,286,450,229); ctx.fill();
    for (const g of grains) {
      if (g.lost) continue;
      const x=450+305*g.r*Math.sin(g.a+angle), y=221+141*g.r*Math.cos(g.a+angle);
      if (g.heavy) {
        ellipse(x,y,11,7,"#222d31"); ellipse(x-2,y-2,5,2,"#738480");
      } else {
        ellipse(x,y,7,4,"#dbc490"); ellipse(x+5,y+4,3,2,"#e6d2a3");
      }
    }
    ctx.fillStyle="#f0dfb3"; ctx.textAlign="center"; ctx.font="18px 'Microsoft YaHei', sans-serif";
    ctx.fillText("▼  盘口",450,409);
    hud(beds[state.bed]+"   "+(state.bed+1)+"/"+beds.length+"     浅砂剩 "+light+"     黑砂 "+black+"（至少留 "+minimum+"）");
  });
}

function crossing(api){
  const {state,save,message,ready,signal}=api;
  const {ctx,hud,loop,control,key,canvas}=arcadeStage(api,"双层栈桥。切换两位矿工，交替踩住机关并跳过断口。");
  fitArcadeCanvas(canvas,ctx,signal);
  const stages = [
    {name:"踏板桥", gaps:[[225,390],[480,655]], cracks:[[712,755],[282,326]], plates:[580,150],
      hint:"两人轮流踩住铜踏板，让同伴过桥。窄断口可以跳过。"},
    {name:"索渡", gaps:[[565,753],[295,652]], cracks:[[765,809],[748,795]],
      hint:"让法夫纳登上木筏，莫罗斯到上层摇轮旁按 E 接手，用左右键送筏。对岸有放桥手柄。"},
    {name:"吊篮送轴", gaps:[[585,780],[550,756]], cracks:[[208,263],[374,428]],
      hint:"下层拾起摇柄，在吊篮旁送上去。上层同伴取走摇柄，装上桥头的绞轮。"}
  ];
  state.span ??= 0;
  if (previewTask?.id === "crossing") {
    const segment = new URLSearchParams(location.search).get("stage");
    if (["1","2","3"].includes(segment)) state.span = Number(segment)-1;
  }
  const floor = [201,371], colors = ["#85d7d4","#ecc476"], names = ["莫罗斯","法夫纳"];
  const held = new Set();
  let players, active, lost, won, raft, steering, bridgeDown, crank, hoist;
  function reset() {
    players = floor.map(y=>({x:52,y,vy:0,ground:true,facing:1}));
    active=1; lost=0; won=false; raft=295; steering=false; bridgeDown=false; crank="ground"; hoist=0;
    held.clear(); next.hidden=true; el("activityFinish").hidden=true;
    action.hidden=state.span===0;
    message(stages[state.span].hint);
    canvas.focus();
  }
  function jump() {
    const p=players[active];
    if (p.ground && !won && !steering) {p.vy=-320;p.ground=false;}
  }
  function swap() {if(!won){active=1-active;steering=false;held.clear();canvas.focus();}}
  function nearby(index,x) {
    return active===index && players[index].ground && Math.abs(players[index].x-x)<40;
  }
  function prompt() {
    if(won) return "";
    if(state.span===1){
      if(nearby(0,215)) return steering?"松开摇轮":"接手摇轮";
      if(!bridgeDown && nearby(1,694)) return "放下上层桥板";
    }
    if(state.span===2){
      if(crank==="ground" && nearby(1,158)) return "拾起摇柄";
      if(crank==="carried" && nearby(1,323)) return "装篮起吊";
      if(crank==="upper" && nearby(0,323)) return "从篮中取摇柄";
      if(crank==="received" && nearby(0,524)) return "装轴落桥";
    }
    return "";
  }
  function interact() {
    if(!prompt()) return;
    if(state.span===1){
      if(active===0){steering=!steering;held.clear();message(steering?"左右键牵动木筏。再按 E 松手，或按空格换人。":stages[1].hint);}
      else {bridgeDown=true;message("上层桥板已经落稳。两个人都可以向旗子走了。");}
    }else{
      crank=({ground:"carried",carried:"rising",upper:"received",received:"installed"})[crank];
      bridgeDown=crank==="installed";
      message(({carried:"带摇柄去下层吊篮。",rising:"吊篮正在上升。换到上层接应。",received:"带摇柄到上层断桥前的绞轮。",installed:"摇柄咬住齿轮，两层桥板一起落下。"})[crank]);
    }
    canvas.focus();
  }
  control("←",()=>held.add("ArrowLeft"),()=>held.delete("ArrowLeft"));
  control("→",()=>held.add("ArrowRight"),()=>held.delete("ArrowRight"));
  control("跳跃",jump); control("换人",swap);
  const action=control("操作机关 · E",interact);
  control("重新过桥",reset);
  const next=control("下一段栈桥",()=>{state.span++;save();reset();});
  key(e=>{
    if(["ArrowLeft","ArrowRight"].includes(e.key)){held.add(e.key);return true;}
    if(e.key==="ArrowUp"){if(!e.repeat)jump();return true;}
    if(e.code==="Space" && e.target.tagName!=="BUTTON"){if(!e.repeat)swap();return true;}
    if(e.code==="KeyE"){if(!e.repeat)interact();return true;}
  });
  document.addEventListener("keyup",e=>held.delete(e.key),{signal});
  window.addEventListener("blur",()=>held.clear(),{signal});
  canvas.onclick=()=>canvas.focus();
  reset();
  function plank(x,to,y){paintProp(ctx,"deck",x,y,to-x,16);}
  function label(text,x,y) {
    ctx.font="bold 17px 'Microsoft YaHei',sans-serif"; ctx.textAlign="center";
    ctx.lineWidth=4; ctx.strokeStyle="#27332e";ctx.strokeText(text,x,y);
    ctx.fillStyle="#fff1ca"; ctx.fillText(text,x,y);
  }
  function handle(x,y){
    paintProp(ctx,"crank",x-13,y-20,32,23);
  }
  loop(dt=>{
    const level=stages[state.span], direction=Number(held.has("ArrowRight"))-Number(held.has("ArrowLeft"));
    const pressed=players.map((p,i)=>level.plates && p.ground && Math.abs(p.x-level.plates[i])<29);
    if(steering) {
      const oldRaft=raft;
      raft=Math.max(295,Math.min(652,raft+direction*135*dt));
      const rider=players[1];
      if(rider.ground && Math.abs(rider.x-oldRaft)<=41) rider.x+=raft-oldRaft;
    }
    if(crank==="rising"){
      hoist=Math.min(1,hoist+dt*.9);
      if(hoist===1)crank="upper";
    }
    if(!won){
      players.forEach((p,i)=>{
        if(i===active && !steering && direction){
          p.facing=direction;
          p.x=Math.max(15,Math.min(877,p.x+direction*210*dt));
        }
        const [a,b]=level.gaps[i],[c,d]=level.cracks[i];
        const ferry=state.span===1 && i===1;
        const supported=ferry ? Math.abs(p.x-raft)<=41 : bridgeDown || pressed[1-i];
        const solid=(p.x<=a||p.x>=b||supported)&&(p.x<=c||p.x>=d);
        const old=p.y;p.vy+=830*dt;p.y+=p.vy*dt;p.ground=false;
        if(solid&&p.vy>=0&&old<=floor[i]+.1&&p.y>=floor[i]){p.y=floor[i];p.vy=0;p.ground=true;}
        if(p.y>floor[i]+55){
          p.x=52;p.y=floor[i];p.vy=0;p.ground=true;lost++;
          message(names[i]+"踩空，回到起点。同伴和机关留在原处。");
        }
      });
      if(players.every(p=>p.x>=833&&p.ground)){
        won=true;held.clear();
        if(state.span<stages.length-1){
          message(state.span===0 ? "前面的桥断得更宽。法夫纳指了指底下的木筏：“我下去，你在上头替我牵着。”" :
            "法夫纳放莫罗斯过了桥，抬头才看见，前头绞轮上的摇柄掉在了自己这层。");
          next.hidden=false;
        } else {
          message("栈桥尽头，两节木槽还并排搁在岸边。");
          ready("两个人都过了栈桥。","去抬木槽");
        }
      }
    }
    ctx.clearRect(0,0,900,430);
    hud("栈桥 "+(state.span+1)+" / "+stages.length+"　"+level.name+"　　当前："+names[active]+(lost?"　失足 "+lost+" 次":""));
    floor.forEach((y,i)=>{
      const cuts=[level.gaps[i],level.cracks[i]].sort((a,b)=>a[0]-b[0]);let end=0;
      for(const [a,b] of cuts){plank(end,a,y);end=b;}plank(end,900,y);
      const [a,b]=level.gaps[i];
      if(state.span===1 && i===1){
        ctx.strokeStyle="#b9ac8e";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(215,171);ctx.lineTo(raft,y-7);ctx.lineTo(652,y-7);ctx.stroke();
      }else if(pressed[1-i] || bridgeDown)plank(a,b,y);
      else{ctx.strokeStyle=colors[1-i];ctx.setLineDash([6,7]);ctx.beginPath();ctx.moveTo(a,y+5);ctx.lineTo(b,y+5);ctx.stroke();ctx.setLineDash([]);}
      if(level.plates){ctx.fillStyle=pressed[i]?"#fff3b4":colors[i];ctx.fillRect(level.plates[i]-27,y-5,54,5);paintProp(ctx,"plate",level.plates[i]-27,y-8,54,9);}
      paintProp(ctx,"flag",838,y-70,45,70);
    });
    if(state.span===1){
      paintProp(ctx,"raft",raft-42,365,84,22);paintProp(ctx,"wheel",181,148,68,54);label("牵索轮",215,135);
      handle(694,361);label(bridgeDown?"已落桥":"放桥柄",694,321);
    }
    if(state.span===2){
      const basketY=358-hoist*170;
      ctx.fillStyle="#634e39";ctx.fillRect(309,118,9,83);ctx.fillRect(307,115,42,7);
      ctx.strokeStyle="#e4cfab";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(337,120);ctx.lineTo(337,basketY);ctx.stroke();
      paintProp(ctx,"basket",310,basketY-28,55,42);label("传递吊篮",337,101);
      paintProp(ctx,"wheel",491,149,66,52);label("落桥绞轮",524,136);
      if(crank==="ground"){handle(158,365);label("摇柄",158,327);}
      if(crank==="rising" || crank==="upper")handle(334,basketY-3);
    }
    players.forEach((p,i)=>{
      const walking=i===active && direction && !steering && !won;
      const pose=!p.ground?"Jump":walking && Math.floor(p.x/24)%2?"Walk":"Idle";
      miner(ctx,p.x,p.y,(i===0?"moros":"fafner")+pose,70,p.facing);
      if((i===1 && crank==="carried") || (i===0 && crank==="received"))handle(p.x+13,p.y-14);
      if(i===active){ctx.fillStyle="#fff4bc";ctx.beginPath();ctx.moveTo(p.x-5,p.y-76);ctx.lineTo(p.x+5,p.y-76);ctx.lineTo(p.x,p.y-68);ctx.fill();}
    });
    const cue=prompt();
    action.disabled=!cue;
    const actionText=cue?cue+" · E":"操作机关 · E";
    if(action.textContent!==actionText)action.textContent=actionText;
  });
}
