"use strict";

// Equal letters describe one parcel in a known complete packing. # is a fixed brace.
const crateOrders = [
  ["AABB","ACDB","CCDD"],
  ["AAABB","ACDBB","CCDDE","FCCEE","FFFEE"],
  ["AA#BBC","ADBBCC","DDDEEC","FFGEHH","FFGGHH"]
];
const cargoNames = ["面粉","皮袋","绳圈","铁具","靴盒","盐袋","干粮","布卷"];
const cargoArt = ["flour","pouch","rope","tools","bootbox","salt","biscuit","cloth"];
function parcelShape(order, mark, rotation) {
  let points=[];
  order.forEach((row,y)=>Array.from(row).forEach((v,x)=>{if(v===mark)points.push([x,y]);}));
  for(let i=0;i<rotation;i++) points=points.map(([x,y])=>[-y,x]);
  const left=Math.min(...points.map(p=>p[0])), top=Math.min(...points.map(p=>p[1]));
  return points.map(([x,y])=>[x-left,y-top]);
}
function packCrates({state, tools, button, message, render, ready, save}) {
  const level=state.crateLevel || 0;
  const total = ({0:1,1:2,3:3})[medicineCoins] ?? crateOrders.length;
  if(level>=total){message("最后一道绳扣系紧，老板把借据收进抽屉。");ready("补给站。装好了补给。","交付货箱");return;}
  const order=crateOrders[level], width=order[0].length;
  const marks=[...new Set(order.join(""))].filter(c=>c!=="#").sort();
  const cargo=state.cargo ||= {};
  const active=state.parcel ||= marks.find(m=>!cargo[m]);
  const rotation=state.angle || 0;
  const occupied=order.join("").split("").map(c=>c==="#"?"#":"");
  Object.entries(cargo).forEach(([m,{x,y,r}])=>{
    parcelShape(order,m,r).forEach(([dx,dy])=>{occupied[(y+dy)*width+x+dx]=m;});
  });
  const board=document.createElement("div");board.className="crate-board";board.style.setProperty("--cols",width);
  const tray=document.createElement("div");tray.className="cargo-tray";
  const stock=document.createElement("div");stock.className="crate-stock";
  const count=document.createElement("p");count.className="crate-count";
  count.textContent="第 "+(level+1)+" / "+total+" 箱　·　已装 "+Object.keys(cargo).length+" / "+marks.length+" 件";
  stock.append(count,tray);
  const work=document.createElement("div");work.className="crate-work";
  work.style.setProperty("--columns",width);work.style.setProperty("--rows",order.length);
  work.append(board,stock);tools.append(work);
  function choose(m) {state.parcel=m;state.angle=0;render();save();}
  function footprint(i) {
    const shape=parcelShape(order,active,rotation);
    const anchor=Math.min(...shape.filter(([,dy])=>dy===0).map(([dx])=>dx));
    const x=i%width-anchor,y=Math.floor(i/width);
    const cells=shape.map(([dx,dy])=>[x+dx,y+dy]);
    const inside=cells.filter(([cx,cy])=>cx>=0 && cx<width && cy<order.length);
    const indices=inside.map(([cx,cy])=>cy*width+cx);
    return {x,y,indices,fits:inside.length===cells.length && indices.every(k=>!occupied[k])};
  }
  function clearPreview(){for(const tile of board.children) delete tile.dataset.preview;}
  board.onpointerleave=clearPreview;
  occupied.forEach((m,i)=>{
    const tile=document.createElement("button");tile.className="crate-cell";
    tile.dataset.mark=m;tile.disabled=m==="#";tile.textContent=m==="#"?"╳":m?cargoNames[marks.indexOf(m)]:"";
    tile.setAttribute("aria-label","箱格 "+(i+1)+(m?" "+tile.textContent:"，空"));
    tile.onfocus=tile.onpointerenter=()=>{
      clearPreview();
      if(!active||m)return;
      const preview=footprint(i);
      for(const k of preview.indices)board.children[k].dataset.preview=preview.fits?"fit":"blocked";
    };
    tile.onclick=()=>{
      if(m){delete cargo[m];choose(m);return;}
      if(!active)return;
      const {x,y,fits}=footprint(i);
      if(!fits){
        message("这里卡住了。换个方向，或点箱里的货腾出位置。");return;
      }
      cargo[active]={x,y,r:rotation};choose(marks.find(k=>!cargo[k]) || "");
    };
    if(m && m!=="#") {
      tile.replaceChildren(propImage(cargoArt[marks.indexOf(m)]));
    }
    board.append(tile);
  });
  marks.forEach((m,i)=>{
    const item=document.createElement("button");item.className="cargo-piece";item.disabled=!!cargo[m];item.setAttribute("aria-pressed",String(m===active));
    const mini=document.createElement("span");mini.className="parcel-shape";
    parcelShape(order,m,m===active?rotation:0).forEach(([x,y])=>{
      const block=document.createElement("i");block.style.gridArea=(y+1)+" / "+(x+1);mini.append(block);
    });
    const topBlocks=[...mini.children].filter(block=>block.style.gridRowStart==="1");
    topBlocks.sort((a,b)=>Number(a.style.gridColumnStart)-Number(b.style.gridColumnStart))[0].classList.add("parcel-anchor");
    item.append(propImage(cargoArt[i]),mini,cargoNames[i]);item.onclick=()=>choose(m);tray.append(item);
  });
  if(active){
    stock.append(button("旋转"+cargoNames[marks.indexOf(active)]+" ↻",()=>{state.angle=(rotation+1)%4;render();}));
    message("");
  }else{
    message("木箱填满了，箱盖正好扣住。");
    stock.append(button(level===total-1?"封上最后一箱":"封箱，换下一张货单",()=>{state.crateLevel=level+1;state.parcel="";state.cargo={};state.angle=0;render();}));
  }
}

const trailSites=["油灯棚","马桩","料场","北渡口","水桶边","晾衣绳","绳仓","东渡口","破木车","旧井","粮棚","南渡口"];
const trailAccounts=[
  {path:[8,4,5,1,2,3], clues:[["车辙","破木车的轮楔刚掉，第一串脚印就在车旁。"],["井沿","旧井的灰没动。脚印先沿同一列往北，到过水桶。"],["绳结","湿布擦过袋口。人从水桶向东穿过晾衣绳，随后向北。"],["拴船索","料场有一块新落下的黑泥。最后两步都朝东。"]]},
  {path:[0,1,5,6,10,11], clues:[["灯芯","这回是在回想同伴的脚步。最先晃动的是油灯棚。"],["马槽","沿东边马桩能看见泥印，接着向南消失在湿布后。"],["绳屑","晾衣绳往东有新落的麻屑。东渡口拴着的船没动。"],["粮袋","一把谷粒从绳仓南边撒到了河边，最后一步向东。"]]},
  {path:[4,8,9,5,6,7], clues:[["桶箍","最后一个人的靴底沾着铁锈，起点在水桶边。"],["车轴","他先往南，绕过车轴，接着往东踩过井旁的青苔。"],["井绳","从旧井起，脚印先向北，再沿着同一行一直往东。"],["船篷","河边只有东渡口的跳板上留了青苔印。"]]}
];
function traceTrail({state,tools,button,message,render,ready,save}) {
  const leg=state.trailLeg || 0;
  if(leg===3 || (leg && state.atTrailFork)){
    const prints=document.createElement("div");
    prints.className="trail-prints";
    prints.setAttribute("aria-hidden","true");
    for(let i=0;i<6;i++)prints.append(document.createElement("i"));
    tools.append(prints);
    message(["","车辙旁，又一串靴印从帐后斜插进来。原来那晚有人在外面等他。","两串脚印到了河边，各自拐了弯。湿泥里还有第三双鞋留下的印子。","最后一双靴印下了跳板，在水边断了。"][leg]);
    ready("","回到剧情",false);
    if(leg<3)button("再查一串脚印",()=>{state.atTrailFork=false;render();});
    return;
  }
  const account=trailAccounts[leg], route=state.route ||= [];
  const startGuide=leg===0 && route.length===0;
  const secondGuide=leg===0 && route.length===1 && route[0]===8;
  const clueIndex=state.clue ?? 0;
  const clueText=document.createElement("p");
  clueText.className="trail-reading";
  clueText.textContent=account.clues[clueIndex].join(" · ");
  tools.append(clueText);
  const board=document.createElement("div");board.className="trail-map";
  const trace=document.createElement("canvas");trace.className="trail-thread";trace.width=800;trace.height=360;
  const pen=trace.getContext("2d");
  pen.strokeStyle="#ffe3aa";pen.lineWidth=3;pen.setLineDash([8,6]);
  pen.beginPath();
  route.forEach((n,i)=>{const x=(n%4+.5)*200,y=(Math.floor(n/4)+.5)*120;
    if(i)pen.lineTo(x,y);else pen.moveTo(x,y);
  });
  pen.stroke();board.append(trace);
  trailSites.forEach((site,i)=>{
    const node=document.createElement("button");const pos=route.indexOf(i);
    const label=document.createElement("span");label.textContent=pos>=0?(pos+1)+" · "+site:site;
    if(startGuide && i===8 || secondGuide && i===4) {
      label.textContent=(startGuide?"起点 · ":"下一步 · ")+site;
      node.classList.add("trail-guide");
    }
    const landmarks=["lantern","post","lumber","boat","bucket","linen","shed","dock","cart","well","store","boat"];
    node.append(propImage(landmarks[i]),label);node.dataset.chosen=String(pos>=0);
    node.onclick=()=>{
      if(pos>=0)route.splice(pos);
      else{
        const last=route.at(-1);
        if(last!=null && Math.abs(last%4-i%4)+Math.abs(Math.floor(last/4)-Math.floor(i/4))!==1){message("两处不相邻，沿着脚印一步一步走。");return;}
        if(route.length===account.path.length){message("脚印已画满，点走错的地点可以撤回。");return;}
        route.push(i);
      }
      render();save();
    };
    board.append(node);
  });tools.append(board);
  const clues=document.createElement("div");clues.className="trail-clues";
  account.clues.forEach(([name,detail],i)=>{
    const node=document.createElement("button");node.textContent=name;
    const clueArt=[["cart","well","rope","boat"],["lantern","post","rope","store"],["bucket","cart","well","dock"]];
    node.prepend(propImage(clueArt[leg][i]));
    node.setAttribute("aria-pressed",String(clueIndex===i));
    node.onclick=()=>{state.clue=i;render();save();};clues.append(node);
  });tools.append(clues);
  let tip="点地图下方的线索，推断下一个地点。";
  if(startGuide) tip="先点地图左下角的破木车。";
  else if(secondGuide) tip="从破木车往上一格，点水桶边。";
  else if(route.length===6) tip="六处已连好，可以核对路线。";
  message("第 "+(leg+1)+" 条路线　·　已选 "+route.length+"/6 处。"+tip);
  if(route.length===account.path.length)button("核对这条路线",()=>{
    const wrong=route.findIndex((v,i)=>v!==account.path[i]);
    if(wrong>=0){message("第 "+(wrong+1)+" 处与痕迹对不上。点该地点撤回，再查看线索。");return;}
    state.trailLeg=leg+1;state.atTrailFork=true;state.route=[];state.clue=null;render();
  });
}
