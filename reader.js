"use strict";
const el = id => document.getElementById(id);
const finalChapter = chapters.findIndex(section => section.title === "【终局抉择】");
const forkLine = chapters[finalChapter].lines.length - 1;
const previewScene = Number(new URLSearchParams(location.search).get("scene"));
const previewTask = activities.find(task => task.id === new URLSearchParams(location.search).get("play"));
const previewEnding = new URLSearchParams(location.search).get("scene") === "ending";
const boxPreview = previewTask?.id === "freight" && new URLSearchParams(location.search).get("box") === "2";
const saveKey = new URLSearchParams(location.search).get("scene") === "finale" ? "sand-and-ash.reader.preview.finale" :
  previewTask ? "sand-and-ash.activity-preview." + previewTask.id + (boxPreview ? ".box2" : "") :
  previewEnding ? "sand-and-ash.reader.preview.ending" :
  previewScene ? "sand-and-ash.reader.preview" : "sand-and-ash.reader.full.v2";
const portraitAppearances = [
  {name:"法夫纳", chapter:0, first:2, last:10},
  {name:"法夫纳", chapter:0, first:12, last:21},
  {name:"法夫纳", chapter:1, first:1, last:14},
  {name:"补给站老板", chapter:1, first:15, last:29},
  {name:"法夫纳", chapter:2, first:2, last:4},
  {name:"老乔", chapter:2, first:5, last:13},
  {name:"法夫纳", chapter:2, first:14, last:19},
  {name:"玛莎", chapter:2, first:22, last:24},
  {name:"法夫纳", chapter:2, first:31, last:34},
  {name:"法夫纳", chapter:3, first:2, last:9},
  {name:"玛莎", chapter:3, first:13, last:16},
  {name:"老乔", chapter:3, first:23, last:29},
  {name:"法夫纳", chapter:3, first:36, last:42},
  {name:"法夫纳", chapter:4, first:1, last:8},
  {name:"老乔", chapter:4, first:12, last:23},
  {name:"补给站老板", chapter:4, first:33, last:34}
];
const portraitFiles = {
  "莫罗斯":"莫罗斯-启程立绘.webp",
  "法夫纳":"法夫纳-启程立绘-握带手臂修订.webp",
  "玛莎":"玛莎-河滩立绘.webp",
  "老乔":"老乔-橄榄绿工装.webp",
  "补给站老板":"补给站老板-柜台立绘.webp"
};
// Conversation stretches. Exclude cutaways and the illustrated memories.
const morosDialogues = [
  [[3,10],[12,17],[19,21]], [[1,14],[16,29]], [[2,13],[16,19],[22,28],[31,34],[37,40]],
  [[2,9],[12,16],[21,29],[36,42]], [[2,8],[12,23]], [], [[3,6]], [[4,9]]
];
const portraitImages = new Map();
function decodedPortrait(name) {
  if (!portraitImages.has(name)) {
    portraitImages.set(name, loadArt("人物/" + portraitFiles[name]).then(image => {
      image.dataset.name = name;
      return image;
    }).catch(error => {
      portraitImages.delete(name);
      throw error;
    }));
  }
  return portraitImages.get(name);
}
let portraitRevision = 0;
async function showPortraits(c, i, illustrated) {
  const revision = ++portraitRevision;
  const speaker = chapters[c].lines[i]?.[0];
  const partner = speaker !== "莫罗斯" && portraitFiles[speaker] ? speaker :
    portraitAppearances.find(p => p.chapter === c && i >= p.first && i <= p.last)?.name;
  const layer = el("portraits");
  if (illustrated || (!partner && !morosDialogues[c].some(([first,last]) => i >= first && i <= last))) {
    layer.hidden = true;
    return;
  }
  let lead, other;
  try {
    [lead, other] = await Promise.all([decodedPortrait("莫罗斯"), partner && decodedPortrait(partner)]);
  } catch {
    if (revision === portraitRevision) layer.hidden = true;
    return;
  }
  if (revision !== portraitRevision) return;
  const previous = el("partnerPortrait");
  const swapping = other && other !== previous && !layer.hidden && !previous.hidden && previous.dataset.name;
  const leadSlot = el("leadPortrait");
  if (leadSlot !== lead) {
    lead.id = "leadPortrait";
    leadSlot.replaceWith(lead);
  }
  layer.hidden = false;
  layer.classList.toggle("paired", !!partner);
  let focus = speaker;
  if (speaker === "旁白" && partner) {
    const morosAction = (c === 0 && [10,17,21].includes(i)) || (c === 1 && [26,27].includes(i))
      || (c === 2 && i === 18) || (c === 3 && [7,14,39].includes(i)) || (c === 4 && [6,17,20].includes(i));
    focus = morosAction ? "莫罗斯" : partner;
  }
  lead.classList.toggle("listening", focus !== "莫罗斯" && (speaker !== "旁白" || !!partner));
  if (other) {
    other.hidden = false;
    other.classList.toggle("listening", focus !== partner);
    if (other !== previous) {
      layer.querySelector(".departing")?.remove();
      previous.removeAttribute("id");
      other.id = "partnerPortrait";
      other.classList.remove("departing");
      for (const animation of other.getAnimations()) animation.cancel();
      if (swapping && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        previous.classList.add("departing");
        layer.append(other);
        const fade = previous.animate([{opacity:1},{opacity:0}], {duration:180});
        other.animate([{opacity:0},{opacity:1}], {duration:180});
        fade.onfinish = () => { if (previous.classList.contains("departing")) previous.remove(); };
      } else previous.replaceWith(other);
    }
  } else {
    previous.hidden = true;
    layer.querySelector(".departing")?.remove();
  }
}
const sceneFiles = [
  "01-西行山道", "02-旧家灯下-灯尽收囊", "03-山道折口-烈日", "04-山脚补给站-赊账柜台",
  "05-河滩营地-入营全景", "06-浅水砂岸-傍晚", "07-两铺帐篷-油灯夜", "08-同一顶帐篷-雨中病榻",
  "09-营地空地-雨后泥场", "10-回水湾-木溜槽", "11-同一顶帐篷-后半夜", "12-矿区木屋-清晨",
  "13-霜白山坡-石英石坟头", "14-上游山谷-夜洪", "15-下游事故滩-次日清早",
  "16-东行马车-回望西路", "17-河边修补棚-工作台", "18-山坡石英石-多年后的黄昏", "19-旧家灯下-莉娜低髻",
  "20-纸包里的金粉", "21-东行的马车-回望", "22-留在河湾的人-河湾坐姿",
  "23-帐篷里的歉意", "24-山坡上的家信-浅景深", "25-木屋窗外的回水湾-晨雾水面", "09-10新机位/09-雨后泥场"
];
// A third field marks full-scene illustrations that already include the characters.
const sceneCues = [
  [[0,1],[11,2,true],[12,1]],
  [[0,3],[15,4]],
  [[0,5],[14,6],[20,7],[21,6],[35,7],[36,5]],
  [[0,9],[2,8],[18,9],[30,26],[31,9],[33,10],[43,7],[44,19],[45,11]],
  [[0,11],[3,23,true],[9,11],[11,12],[17,20,true],[20,12],[23,25,true],[24,12],[26,13],[27,5],[30,14],[31,15],[35,13],[37,24,true]],
  [[0,24,true]],
  [[0,13],[2,16],[6,21,true]],
  [[0,17],[14,18],[15,22,true]]
];
let requestedScene;
const nextScenery = new Image();
nextScenery.fetchPriority = "low";
function setScenery(scene) {
  if (scene === requestedScene) return;
  requestedScene = scene;
  const layer = el("scenery");
  const path = scene === 1 ? "背景/01-西行山道.webp" : "背景/" + sceneFiles[scene - 1] + ".webp";
  loadArt(path).then(image => {
    if (requestedScene !== scene) return;
    const previous = layer.lastElementChild;
    layer.replaceChildren(...(previous ? [previous] : []), image);
    if (previous && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      image.animate([{opacity:0},{opacity:1}], {duration:260}).finished.then(() => previous.remove());
    } else previous?.remove();
    if (!navigator.connection?.saveData && location.protocol !== "file:") {
      const next = sceneCues[chapter].find(([start]) => start > line);
      if (next && next[1] !== 1) nextScenery.src = "背景/" + sceneFiles[next[1] - 1] + ".webp";
    }
  }).catch(() => {
    if (requestedScene === scene) requestedScene = undefined;
  });
}
let chapter = 0;
let line = 0;
let titleAnimation;
let drafts = {};
let completed = new Set();
let medicineCoins = null;
let selectedOptions = {};
function saveProgress() {
  try { localStorage.setItem(saveKey, JSON.stringify({version:3, chapter, line, drafts, medicineCoins, selectedOptions, completed: [...completed]})); } catch {}
}
function pendingTask() {
  return activities.find(task => task.chapter === chapter && task.line === line && !completed.has(task.id) && (task.id !== "letter" || medicineCoins !== null));
}
try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  if (saved && (saved.version || 1) < 3 && saved.chapter === 3 &&
      (saved.line > 30 || (saved.line === 30 && (saved.drafts?.crossing || saved.completed?.includes("crossing"))))) saved.line += 2;
  if (saved && !saved.version) {
    if (saved.chapter === 6 && saved.line >= 8) saved.line += 2;
    if (saved.chapter === 7 && saved.line >= 11) saved.line = Math.min(saved.line + 3, chapters[7].lines.length);
  }
  if (saved && Number.isInteger(saved.chapter) && Number.isInteger(saved.line)
      && (chapters[saved.chapter]?.lines[saved.line] || (saved.line === -1 && saved.chapter >= 0 && saved.chapter < finalChapter)
          || (saved.chapter > finalChapter && saved.line === chapters[saved.chapter]?.lines.length))) {
    ({chapter, line} = saved);
    drafts = saved.drafts || {};
    if ([0,1,3].includes(saved.medicineCoins)) medicineCoins = saved.medicineCoins;
    completed = new Set((saved.completed || Object.keys(saved.entries || {})).filter(id => activities.some(task => task.id === id)));
    selectedOptions = saved.selectedOptions || {};
    for (const task of activities.filter(t => t.choices && completed.has(t.id))) {
      if (selectedOptions[task.id] !== undefined) continue;
      if (task.choices.length === 1) selectedOptions[task.id] = 0;
      if (task.id === "coins") selectedOptions.coins = task.choices.findIndex(option => option[2] === medicineCoins);
    }
    if (selectedOptions.pack === undefined) completed.delete("pack");
    showResumeMenu();
  }
} catch { /* Reading also works with browser storage disabled. */ }

function setReadingMusic(c) {
  let music = "启程";
  if (c === 2) music = "河湾";
  if (c >= 3) music = "纸上";
  score.set(music, c === 4 && line === 10 ? 0 : .46);
}

const tentImpact = new Audio("音效/帐内闷响.wav");
tentImpact.volume = .68;
let trailOpeningTimer;
function show(c, i) {
  clearTimeout(trailOpeningTimer);
  const strike = c === 4 && i === 10;
  el("game").classList.toggle("stone-raised", c === 4 && i === 9);
  el("game").classList.toggle("stone-strike", strike);
  tentImpact.pause();
  tentImpact.currentTime = 0;
  if (strike && score.enabled) tentImpact.play().catch(() => {});
  if (titleAnimation) {
    titleAnimation.onfinish = null;
    titleAnimation.cancel();
    titleAnimation = null;
  }
  chapter = c;
  line = i;
  const section = chapters[c];
  const letter = el("receivedLetter");
  letter.hidden = c !== 4 || i !== 36;
  if (!letter.hidden && !letter.firstChild) letter.append(propImage("newsLetter"));
  const [, scene, illustrated] = sceneCues[c].findLast(([start]) => start <= Math.max(0, i));
  const tentCloseup = c === 4 && (i === 9 || i === 10);
  setScenery(tentCloseup ? 23 : scene);
  setReadingMusic(c);
  showPortraits(c, i, illustrated || tentCloseup);
  const opening = i === -1;
  const endingScreen = c > finalChapter && i === section.lines.length;
  const fork = c === finalChapter && i === forkLine;
  el("choices").hidden = !fork;
  el("ending").hidden = !endingScreen;
  el("intro").hidden = !opening;
  el("reading").hidden = opening || endingScreen || fork;
  el("storyAction").hidden = true;
  el("actionEcho").hidden = true;
  saveProgress();
  if (endingScreen) {
    el("next").hidden = true;
    el("endBranch").textContent = section.title;
    el("ending").classList.remove("scattering");
    el("endActions").hidden = true;
    el("lastWords").disabled = false;
    el("lastWords").setAttribute("aria-label", lastSentence + " 点击收束为片名");
    el("lastWords").focus();
    return;
  }
  if (opening) {
    const title = el("introTitle");
    title.textContent = section.title.split("　")[0];
    el("introSummary").textContent = section.summary;
    el("intro").focus();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    titleAnimation = el("introCopy").animate(
      still ? [{opacity:1}, {opacity:1}] : [
        {opacity:0, easing:"ease-in-out"}, {opacity:1, offset:0.14}, {opacity:1, offset:0.84, easing:"ease-in-out"}, {opacity:0}
      ],
      {duration:2500, fill:"both"}
    );
    titleAnimation.onfinish = () => advance();
    return;
  }
  const [speaker, words] = section.lines[i];
  const last = i === section.lines.length - 1;
  const ended = c > finalChapter && last;
  el("chapter").textContent = section.title;
  el("counter").textContent = (i + 1) + " / " + section.lines.length;
  el("who").textContent = speaker === "旁白" ? "" : speaker;
  let continuation = "";
  if (medicineCoins !== null) {
    if (c === 2 && i === 35) continuation = {
      0:"东行的车明早就走。他给莉娜写了封信，信里只说自己到了，一切都好。",
      1:"东行的车明早就走。他写下镇医的地址，从衣袋里摸出特意留下的那枚钱。",
      3:"东行的车明早就走。他把药方又抄了一遍，在纸角写道：“劳您分几次，给莉娜送去。”"
    }[medicineCoins];
    if (c === 4 && i === 35) continuation = {
      0:"信里夹着他从河滩寄回去的那页问候。纸角被摸得起了毛，末尾添了两个歪歪斜斜的字：收到了。",
      1:"信里夹着镇医的收条。一枚金币，药送到家那天，是莉娜自己出来开的门。",
      3:"镇医把三次送药的日期写在药方背面。最后一行字小得很：今天她睡得安稳，剩下的话，等她醒了再说。"
    }[medicineCoins];
  }
  el("line").textContent = words + continuation;
  el("line").hidden = fork;
  el("back").disabled = c === 0 && i === 0;
  el("next").hidden = fork || !!pendingTask()?.choices;
  el("passage").scrollTop = 0;
  const priorAction = activities.find(t => t.choices && t.chapter === c && t.line + 1 === i && completed.has(t.id));
  const response = priorAction?.choices[selectedOptions[priorAction.id]]?.[1];
  if (response) {
    el("actionEcho").textContent = response;
    el("actionEcho").hidden = false;
  }
  el("next").textContent = ended ? "查看终幕　›" : last ? "继续　›" : "下一段　›";
  const task = pendingTask();
  if (task?.choices) {
    el("actionPrompt").textContent = task.prompt || "";
    el("actionButtons").dataset.task=task.id;
    el("actionButtons").replaceChildren(...task.choices.map(([label,,reserve], index) => {
      const option = document.createElement("button");
      option.textContent = label;
      const object = ({coins:"coins",dust:"dustPacket",plane:"plane",cloth:"cloth"})[task.id] || (label==="药方"?"paper":"book");
      if (task.id !== "spool") option.prepend(propImage(object));
      option.onclick = event => {
        event.stopPropagation();
        if (task.id === "coins") medicineCoins = reserve;
        selectedOptions[task.id] = index;
        finishTask(task);
      };
      return option;
    }));
    el("storyAction").hidden = false;
  } else if (task) el("next").textContent = task.title + "　›";
  if (strike && task?.id === "struggle") {
    trailOpeningTimer = setTimeout(() => {
      if (!el("game").hidden && !el("activity").open && pendingTask() === task) advance();
    }, 1800);
  }
}
function firstPage(c) {
  return c < finalChapter ? -1 : 0;
}
function finishTask(task) {
  completed.add(task.id);
  delete drafts[task.id];
  advanceStory();
  if (el("activity").open) el("activity").close();
  if (line >= 0) {
    const target = !el("storyAction").hidden ? el("actionButtons").firstElementChild :
      el("next").hidden ? el("choices").firstElementChild : el("next");
    target.focus({preventScroll:true});
  }
}
function advance() {
  const task = pendingTask();
  if (task?.choices) return;
  if (task?.play) {
    runActivity(task, drafts[task.id] ||= {}, saveProgress, () => finishTask(task));
    return;
  }
  advanceStory();
}
function advanceStory() {
  if (line === -1) { show(chapter, 0); el("next").focus(); }
  else if (line + 1 < chapters[chapter].lines.length) show(chapter, line + 1);
  else if (chapter < finalChapter) show(chapter + 1, firstPage(chapter + 1));
  else if (chapter > finalChapter && line === chapters[chapter].lines.length - 1) show(chapter, line + 1);
  if (line >= 0 && !el("choices").hidden) el("choices").firstElementChild.focus();
}
function back() {
  if (line > 0) show(chapter, line - 1);
  else if (chapter > finalChapter) show(finalChapter, forkLine);
  else if (chapter > 0) show(chapter - 1, chapters[chapter - 1].lines.length - 1);
}
el("back").onclick = event => {
  back();
  if (event.detail && !el("next").hidden) el("next").focus({preventScroll:true});
};
el("next").onclick = advance;
el("endBack").onclick = () => { back(); el("next").focus(); };
const lastSentence = "砂来，砂去，最后只剩灰烬。";
const lastWords = el("lastWords");
Array.from(lastSentence).forEach((letter, index) => {
  const glyph = document.createElement("span");
  glyph.textContent = letter;
  glyph.style.setProperty("--ink-position", (index * 100 / (lastSentence.length - 1)) + "%");
  glyph.setAttribute("aria-hidden", "true");
  glyph.style.setProperty("--delay", index * 32 + "ms");
  if (letter === "砂" || letter === "烬") {
    const sand = letter === "砂";
    glyph.classList.add("coverGlyph", sand ? "sandGlyph" : "ashGlyph");
    const ink = new Image();
    ink.src = titleInk.src;
    ink.alt = "";
    glyph.append(ink);
    if (index === 0 || !sand) {
      glyph.classList.add("titleGlyph");
      // Align the two clipped copies to the same full-image rectangle at rest.
      const origin = sand ? .225 : .724;
      const slide = ((lastSentence.length - 1) / 2 - index) * 1.07 + (origin - .5) * 3.564583;
      glyph.style.setProperty("--slide", slide + "em");
    }
  }
  lastWords.append(glyph);
});
function scatterWords() {
  if (lastWords.disabled) return;
  lastWords.disabled = true;
  el("ending").classList.add("scattering");
  lastWords.setAttribute("aria-label", "砂烬");
  const effects = lastWords.getAnimations({subtree:true});
  Promise.allSettled(effects.map(effect => effect.finished)).then(() => {
    if (el("ending").hidden || !el("ending").classList.contains("scattering")) return;
    el("endActions").hidden = false;
    el("endHome").focus({preventScroll:true});
  });
}
lastWords.onclick = scatterWords;
el("reselect").onclick = () => { show(finalChapter, forkLine); el("choices").firstElementChild.focus(); };
el("game").addEventListener("click", event => {
  if (event.target.closest("button")) return;
  if (!el("ending").hidden) { scatterWords(); return; }
  if (line === -1 || !el("next").hidden) advance();
});
for (const [index, btn] of Array.from(el("choices").children).entries()) {
  btn.onclick = () => { show(finalChapter + 1 + index, 0); el("next").focus(); };
}
const menu = el("directory");
chapters.slice(0, finalChapter + 1).forEach((section, i) => {
  const button = document.createElement("button");
  button.textContent = section.title;
  button.onclick = () => {
    menu.close();
    show(i, firstPage(i));
    if (line >= 0) el("choices").firstElementChild.focus();
  };
  el("chapterList").append(button);
});
el("menu").onclick = () => menu.showModal();
el("closeMenu").onclick = () => menu.close();
document.addEventListener("keydown", event => {
  if (el("game").hidden || document.querySelector("dialog[open]") || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "ArrowLeft") { event.preventDefault(); back(); }
  const pageKey = event.key === "ArrowRight" || (event.key === " " && !event.target.closest("button"));
  if (pageKey && !el("ending").hidden) { event.preventDefault(); scatterWords(); }
  else if (pageKey && (line === -1 || !el("next").hidden)) { event.preventDefault(); advance(); }
});
function enterGame(c, i) {
  el("cover").hidden = true;
  el("game").hidden = false;
  show(c, i);
  if (line >= 0 && el("ending").hidden) (!el("storyAction").hidden ? el("actionButtons").firstElementChild :
    !el("choices").hidden ? el("choices").firstElementChild : el("next").hidden ? el("home") : el("next")).focus();
}
function showResumeMenu() {
  el("start").hidden = true;
  el("resume").hidden = false;
  el("restart").hidden = false;
}
function newGame() {
  drafts = {}; completed.clear(); medicineCoins = null; selectedOptions = {};
  enterGame(0, firstPage(0));
}
el("start").onclick = newGame;
const restartDialog = el("restartDialog");
el("restart").onclick = () => {
  restartDialog.returnValue = "";
  restartDialog.showModal();
};
restartDialog.onclose = () => {
  if (restartDialog.returnValue === "restart") newGame();
};
el("resume").onclick = () => enterGame(chapter, line);
function showTitlePage() {
  clearTimeout(trailOpeningTimer);
  score.set("启程");
  el("game").hidden = true;
  if (titlePage.hidden) titlePage.hidden = false;
  showResumeMenu();
  el("resume").focus();
}
el("home").onclick = showTitlePage;
el("endHome").onclick = async () => {
  if (titlePage.classList.contains("returning")) return;
  if (stillCover.matches) { showTitlePage(); return; }
  const left = lastWords.querySelector(".titleGlyph img").getBoundingClientRect();
  const width = left.width;
  const travelingInk = titleInk.cloneNode();
  travelingInk.alt = "";
  Object.assign(travelingInk.style, {position:"fixed", zIndex:3, pointerEvents:"none", left:left.x+"px", top:left.y+"px", width:width+"px", height:"auto", transformOrigin:"top left", opacity:1});
  document.body.append(travelingInk);
  lastWords.style.visibility = "hidden";
  el("game").inert = true;
  titlePage.inert = true;
  titlePage.classList.add("returning");
  titlePage.hidden = false;
  const target = titleInk.getBoundingClientRect();
  const timing = {duration:900,easing:"cubic-bezier(.35,0,.2,1)",fill:"both"};
  const background = titlePage.animate([{opacity:0},{opacity:0,offset:.18},{opacity:1}],timing);
  const flight = travelingInk.animate([
    {transform:"none",filter:getComputedStyle(lastWords.querySelector(".titleGlyph")).filter},
    {transform:`translate(${target.x-left.x}px,${target.y-left.y}px) scale(${target.width/width})`,filter:"none"}
  ],timing);
  await Promise.allSettled([background.finished,flight.finished]);
  travelingInk.remove();
  background.cancel();
  lastWords.style.removeProperty("visibility");
  titlePage.classList.remove("returning");
  el("game").inert = titlePage.inert = false;
  showTitlePage();
};
function loadProfiles() {
  if (el("bios").childElementCount) return;
  for (const bio of cast) {
    const paragraph = document.createElement("p");
    paragraph.textContent = bio;
    const name = bio.split("　")[0];
    if (portraitFiles[name]) {
      const image = new Image();
      image.src = "人物/" + portraitFiles[name];
      image.alt = "";
      paragraph.prepend(image);
    }
    el("bios").append(paragraph);
  }
}
el("openProfiles").onclick = () => { loadProfiles(); el("profiles").showModal(); };
el("closeProfiles").onclick = () => el("profiles").close();
const landingURL = new URL(location.href);
const returnId = landingURL.searchParams.get("afterActivity") || landingURL.searchParams.get("afterSkip");
const returnedTask = activities.find(task => task.play && task.id === returnId);
if (returnedTask) {
  landingURL.searchParams.delete("afterActivity");
  landingURL.searchParams.delete("afterSkip");
  history.replaceState(null, "", landingURL.href);
  chapter = returnedTask.chapter;
  line = returnedTask.line;
  completed.add(returnedTask.id);
  delete drafts[returnedTask.id];
  el("cover").hidden = true;
  el("game").hidden = false;
  advanceStory();
  if (line >= 0 && !el("next").hidden) el("next").focus({preventScroll:true});
} else if (previewTask) {
  if (previewTask.id === "letter") {
    const reserve = Number(landingURL.searchParams.get("reserve") ?? 1);
    medicineCoins = [0,1,3].includes(reserve) ? reserve : 1;
    delete drafts.letter;
  }
  if (previewTask.id === "coins") {
    medicineCoins = null;
    completed.delete("freight");
    delete drafts.freight;
  }
  if (completed.has(previewTask.id) || previewTask.id === "bank") delete drafts[previewTask.id];
  completed.delete(previewTask.id);
  if (boxPreview) drafts.freight = {crateLevel:1};
  enterGame(previewTask.chapter, previewTask.line);
  if (previewTask.play) advance();
} else if (landingURL.searchParams.get("scene") === "finale") {
  enterGame(7, chapters[7].lines.length);
} else if (previewEnding) {
  if (chapter > finalChapter) enterGame(chapter, line);
  else enterGame(finalChapter, forkLine);
} else if (previewScene) {
  const requestedLine = Number(landingURL.searchParams.get("line")) - 1;
  let c = sceneCues.findIndex(cues => cues.findLast(([start]) => start <= requestedLine)?.[1] === previewScene);
  if (c < 0) c = sceneCues.findIndex(cues => cues.some(([, scene]) => scene === previewScene));
  if (c >= 0) {
    const cue = sceneCues[c].findLast(([start]) => start <= requestedLine);
    const entry = sceneCues[c].find(([, scene]) => scene === previewScene)[0];
    if (previewScene === 11 && c === 4 && [9,10].includes(requestedLine)) {
      if (completed.delete("struggle")) delete drafts.struggle;
    }
    enterGame(c, chapters[c].lines[requestedLine] && cue?.[1] === previewScene ? requestedLine : entry);
  }
}


