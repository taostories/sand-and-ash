"use strict";

const activities = [
  {id:"paper", chapter:0, line:10, title:"药方上的名字", hint:"用指尖擦去纸上的浮砂。", play:wipePaper},
  {id:"door", chapter:1, line:14, title:"山脚补给站", hint:"按住木门向右推，两扇门打开后进入柜台。", play:openDoor},
  {id:"coins", chapter:1, line:26, prompt:"“三枚都给我，装一箱。”\n“付两枚的话，旁边那箱也得你搬。”\n“一枚都不掏？行，三箱都归你装。”", choices:[
    ["全付货款","三枚都付货款，仍差九枚。",0],["留一枚","两枚付货款，一枚留作药钱。还差十枚。",1],["都留作药钱","三枚药钱收回口袋，十二枚货款只能赊。",3]]},
  {id:"freight", chapter:1, line:28, title:"柜台装箱", hint:"选货件，点箱格放下金色起点。点已装的货可以取回。", play:packCrates},
  {id:"warehouse", chapter:2, line:0, title:"河岸卸货", hint:"点空地走过去，再点身旁的木箱，把它推到铜框里。也可以用方向键移动。", play:warehouse},
  {id:"winch", chapter:2, line:18, title:"浅湾留砂", hint:"左右键转盘，把浅色砂粒转到下方盘口。按住空格引水，松开收水，留住深色黑砂。", play:washPan},
  {id:"pan", chapter:2, line:29, title:"黑砂里的金光", hint:"记住金光，跟着盘子转。", play:pan},
  {id:"letter", chapter:2, line:35, title:"捎往东边的信", hint:"", play:sendLetter},
  {id:"spool", chapter:3, line:30, choices:[["捡起线轴",""]]},
  {id:"crossing", chapter:3, line:32, title:"两人过栈桥", hint:"左右移动，上键跳跃，空格换人。靠近机关按 E 或点操作键。两个人都要到右岸。", play:crossing},
  {id:"struggle", chapter:4, line:10, title:"夜里的去向", hint:"读线索，在地图上依次点出 6 个地点。每一步只能向上、下、左、右走一格。点已选地点可从那里撤回。", play:traceTrail},
  {id:"dust", chapter:4, line:17, choices:[["接过金粉","纸包轻轻一斜，几粒金粉停在掌纹里。"]]},
  {id:"window", chapter:4, line:22, title:"木屋的晨光", hint:"向上抬起窗扇，看看老乔一直望着的地方。", play:openWindow},
  {id:"bank", chapter:4, line:31, title:"水退以后", hint:"点岸上的毡帽、铁锹或皮囊，看看水退后留下了什么。", play:bank},
  {id:"pack", chapter:6, line:1, prompt:"马车在等。临行前，再看一眼什么？", choices:[
    ["药方","沿着旧折痕收好药方，系紧了包袱。"],["账本","合上账本，把它压进包袱底下。"]]},
  {id:"plane", chapter:7, line:5, choices:[["顺纹推刨","薄薄的木花卷起。侧板刚好嵌进槽口。"]]},
  {id:"cloth", chapter:7, line:11, choices:[["递给他粗布",""]]}
];

function runActivity(task, state, save, finish) {
  const tools = el("activityTools");
  const feedback = el("activityFeedback");
  const next = el("activityFinish");
  const dialog = el("activity");
  if (dialog.open) return;
  const session = new AbortController();
  let tapToContinue = false;
  let pressedAfterFinish = false;
  session.signal.addEventListener("abort", () => {
    tools.replaceChildren();
    next.onclick = null;
    el("leaveActivity").onclick = null;
  }, {once:true});
  dialog.addEventListener("close", () => { if (!dialog.open) session.abort(); }, {signal:session.signal});
  dialog.addEventListener("cancel", () => session.abort(), {signal:session.signal});
  dialog.addEventListener("pointerdown", () => { pressedAfterFinish = tapToContinue; }, {capture:true, signal:session.signal});
  dialog.addEventListener("click", event => {
    if (!tapToContinue || next.hidden || !pressedAfterFinish) return;
    const control = event.target.closest("button");
    if (!control || control.matches(".prescription")) next.click();
  }, {signal:session.signal});
  function complete() {
    if (session.signal.aborted || !el("activity").open) return;
    session.abort();
    finish();
  }
  function button(label, action) {
    const node = document.createElement("button");
    node.textContent = label;
    node.onclick = () => { action(); save(); };
    tools.append(node);
    return node;
  }
  function message(text) { feedback.textContent = text; }
  function render() {
    tools.replaceChildren();
    message("");
    next.hidden = true;
    tapToContinue = false;
    task.play({state, tools, save, button, message, render, complete, signal:session.signal, ready(note, label = "继续剧情　›", finished = true) {
      next.textContent = label;
      next.hidden = false;
      next.onclick = complete;
      tapToContinue = finished;
      if (finished) {
        message(feedback.textContent + "　点击空白处继续剧情。");
        if (dialog.open) next.focus({preventScroll:true});
      }
    }});
  }
  el("leaveActivity").onclick = complete;
  el("activityTitle").textContent = task.title;
  el("activity").dataset.task = task.id;
  el("activityHint").textContent = task.hint;
  render();
  dialog.showModal();
  if (tapToContinue && !next.hidden) next.focus({preventScroll:true});
  else if (document.activeElement === el("leaveActivity")) {
    tools.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
  }
}

function pan({state, tools, save, button, message, render, ready}) {
  const rounds = state.rounds || 0;
  if (rounds === 3 || (rounds && !state.spots && !state.nextPan)) {
    const gold = propImage("dustPacket");
    gold.classList.add("pan-find");
    tools.append(gold);
    message(rounds === 1 ? "水退下去。黑砂里还亮着那几粒，小得连指尖都捏不住。" : "他把新淘到的几粒拨到一处，拢进掌心。");
    ready("", "收好金粉，继续赶路", false);
    if (rounds < 3) button("再淘一盘", () => {state.nextPan=true;render();});
    return;
  }
  const rotation = [90,-90,180][rounds];
  const side = state.side ||= state.spots ? 3 : rounds+3;
  const direction = ["顺时针转四分之一圈","逆时针转四分之一圈","转半圈"][rounds];
  if (!state.spots) {
    const spots = new Set();
    while (spots.size < rounds+2) spots.add(Math.floor(Math.random()*side*side));
    state.spots = [...spots];
  }
  const covered = !!state.covered;
  const found = state.found ||= [];
  const grid = document.createElement("div");
  grid.className = "sand-grid";
  grid.setAttribute("role","group");
  grid.style.setProperty("--side",side);
  grid.setAttribute("aria-label","淘金盘，"+side+"行"+side+"列");
  tools.append(grid);
  const targets = state.spots.map(i => {
    const x=i%side, y=Math.floor(i/side);
    if (rotation===180) return side*side-1-i;
    return rotation===90 ? x*side+side-1-y : (side-1-x)*side+y;
  });
  for (let i=0;i<side*side;i++) {
    const cell=document.createElement("button");
    const gold = covered ? found.includes(i) : state.spots.includes(i);
    cell.disabled = !covered || gold || state.missed != null;
    cell.textContent = gold ? "◆" : state.missed===i ? "×" : "·";
    if (gold) cell.replaceChildren(propImage("gold"));
    cell.classList.toggle("gold",gold);
    cell.setAttribute("aria-label","第"+(Math.floor(i/side)+1)+"行第"+(i%side+1)+"列"+(gold?"，金粒":""));
    cell.onclick=()=>{
      if (targets.includes(i)) {
        found.push(i);
        if (found.length===targets.length) {
          state.rounds=rounds+1;delete state.spots;delete state.found;delete state.side;state.covered=false;state.nextPan=false;
        }
      } else state.missed=i;
      render();save();
    };
    grid.append(cell);
  }
  if (!covered) {
    message((rounds ? "上一盘已收好。 " : "")+"记住这 "+state.spots.length+" 处金光，盘子将"+direction+"。");
    button("看好了，转盘", () => {
      state.covered=true;render();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        tools.querySelector(".sand-grid").animate([{transform:"rotate("+(-rotation)+"deg)"},{transform:"rotate(0)"}],{duration:420,easing:"ease-out"});
    });
  } else if (state.missed != null) {
    message("这里是云母。再看一眼原来的盘底，沿盘沿想一想它转向了哪里。");
    button("再看一眼",()=>{state.missed=null;state.covered=false;state.found=[];render();});
  } else message("已"+direction+"。点出金粒现在的位置　"+found.length+" / "+targets.length);
}

function sendLetter({state, tools, button, message, render, ready}) {
  const reserve = medicineCoins ?? 0;
  const packed = state.packed || 0;
  const sheet = document.createElement("div");
  sheet.className = "letter-sheet";
  sheet.dataset.reserve = reserve;
  sheet.classList.toggle("sealed", !!state.sealed);
  const letter = {
    0:["homeLetter","homeEnvelope","莉娜：我到了，一切都好。哥哥　莫罗斯"],
    1:["linedLetter","stitchedEnvelope","镇医先生：随信一枚药钱，请给莉娜配药。莫罗斯"],
    3:["foldedNote","tiedEnvelope","镇医先生：三枚钱随药方寄上。请分三次送药。莫罗斯"]
  }[reserve];
  sheet.setAttribute("role","img");
  sheet.setAttribute("aria-label",state.sealed ? (reserve ? "镇医亲启" : "莉娜亲启") : letter[2]);
  sheet.append(propImage(letter[state.sealed ? 1 : 0]));
  for (let i=0; i<packed; i++) {
    const coin = document.createElement("i");
    coin.className = "letter-coin";
    coin.style.setProperty("--coin-index",i);
    sheet.append(coin);
  }
  tools.append(sheet);
  if (state.sealed) {
    message(reserve ? "莫罗斯把信交给车夫，叮嘱他一定送到镇医手里。" : "他把信交给车夫。信里只有一句：我到了，一切都好。");
    ready("", "目送马车", false);
  } else if (packed < reserve) {
    message(reserve === 1 ? "只这一枚。他挑开信封内衬的一角。" : "三枚钱摊在手里。他沿着药方的折痕，一枚一枚往里放。");
    button(reserve === 1 ? "把一枚钱缝进内衬" : "放入第" + ["一","二","三"][packed] + "枚钱", () => {state.packed=packed+1;render();});
  } else {
    message(reserve === 0 ? "他在衣袋里摸了摸，慢慢把信纸抚平。" : reserve === 1 ? "他把线头打了个结，钱在纸里轻轻碰了一下。" : "他折起药方，把三枚钱紧紧包在里面。");
    button(reserve ? "封好，交给车夫" : "抚平家信，封好递出", () => {state.sealed=true;render();});
  }
}

function bank({state, button, message, render, ready}) {
  const objects = {"长柄铁锹":"泥裹住了锹刃。顺着木柄望过去，上游只剩晨雾。","皮囊":"囊口敞着，底下积了一小撮湿砂。","毡帽":"他蹲下来，把陷在泥里的帽檐轻轻扶正。"};
  const seen = state.seen ||= [];
  for (const name of Object.keys(objects)) {
    const hotspot=button("", () => {
      if (!seen.includes(name)) seen.push(name);
      state.last = name;
      hotspot.dataset.seen = "true";
      message(objects[name]);
      ready("事故滩。看过" + seen.join("、") + "。", "离开河滩", false);
    });
    hotspot.setAttribute("aria-label",name);
    hotspot.title=name;
    hotspot.dataset.seen=String(seen.includes(name));
  }
  message(objects[state.last] || "水洼倒映着天光，岸边散着几件遗物。");
  ready(seen.length ? "事故滩。看过" + seen.join("、") + "。" : "在事故滩站了一会儿。", "离开河滩", false);
}







