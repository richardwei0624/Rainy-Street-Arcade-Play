
'use strict';
const byId = id => document.getElementById(id);
const canvas = byId('game');
const ctx = canvas.getContext('2d');
const ui = Object.fromEntries(['health','lives','bossHealth','bossRow','bossName','stageProgress','score','cue','overlay','title','subtitle','action','sound'].map(id => [id, byId(id)]));
const W = canvas.width, H = canvas.height;
const ORIGINAL_WORLD=4860, STATION=4320, HALL=4800, HOTEL=5280, DOJO=5760;
const WORLD = 6300, BACK = 160, FRONT = 246;
const ALLEY = 1340, OVERPASS = 1820, FREIGHT = 2340;
const STARTING_LIVES = 5;
const difficultyProfiles={
  easy:{hp:.82,damage:.72,speed:.90},
  normal:{hp:1,damage:1,speed:1},
  hard:{hp:1.24,damage:1.23,speed:1.12}
};
let difficulty=difficultyProfiles.normal;
let continuePending=false, checkpoint=null;
const BURST_INTERVAL = 4;
const lateScenes = [
  {start:FREIGHT,end:2805,label:'貨運集散場',wall:'#493a43',light:'#f1a069',kind:'freight'},
  {start:2805,end:3285,label:'停電地下道',wall:'#26283a',light:'#b6a8f2',kind:'tunnel'},
  {start:3285,end:3760,label:'廟埕夜市',wall:'#542e39',light:'#ffd480',kind:'market'},
  {start:3760,end:4320,label:'河岸封鎖線',wall:'#263943',light:'#ffac78',kind:'tunnel'},
  {start:STATION,end:HALL,label:'市府轉運站入口',wall:'#303447',light:'#f4bf73',kind:'tunnel'},
  {start:HALL,end:HOTEL,label:'市府轉運站大廳',wall:'#3a3d4d',light:'#ffc887',kind:'tunnel'},
  {start:HOTEL,end:DOJO,label:'霓虹酒店',wall:'#462a3e',light:'#f17ab3',kind:'market'},
  {start:DOJO,end:WORLD,label:'天台拳館',wall:'#39364a',light:'#f5d592',kind:'dojo'}
];
const keys = new Set();
const joystick = byId('joystick');
const stick = {pointer:null,x:0,y:0,cx:0,cy:0,size:100};
const stickZone = byId('stickZone');
const pad = {x:0,y:0,id:null,prev:{}};
const heroNames={ahTing:'阿霆',ato:'阿拓'};
const chordKeys=new Set(['KeyI','KeyJ','KeyK','KeyM']);
const actionChords={KeyIKeyJ:'Claw',KeyIKeyK:'Sweep',KeyIKeyM:'Grab',KeyJKeyK:'Jump',KeyJKeyM:'Dive',KeyKKeyM:'Palm'};
const movementKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS'];
let lastDirection='',lastDirectionAt=-Infinity,guardHeld=0;
const touchKeys=new Set(), padKeys=new Set();
const actionHeld=key=>keys.has(key)||touchKeys.has(key)||padKeys.has(key);
const chordWindow = .06;
let pendingKey = null;
const attacks = {
  eagleKick:{name:'雷鷹飛踢',wind:.24,end:.59,reach:58,depth:18,step:215,damage:28,push:24,points:150,knock:true,hitBoom:1.55,aura:'thunder'},
  flipKick:{name:'翻身迴旋踢',wind:.28,end:.61,reach:58,depth:22,step:60,damage:23,push:20,points:135,knock:true},

  tonyGuardA:{wind:.35,end:.69,reach:29,depth:14,damage:9,push:9},
  tonyGuardB:{wind:.42,end:.79,reach:33,depth:15,damage:11,push:13},
  tonyGuardC:{wind:.29,end:.64,reach:32,depth:15,damage:8,push:8},
  mambaFlurry:{name:'萬蛇衝擊',wind:.25,end:.80,reach:66,depth:19,damage:6,push:2,trigger:56,armor:true},
  venomKick:{name:'毒蛇踢擊',wind:.32,end:.75,reach:77,depth:17,damage:23,push:25,trigger:87,dash:155,knock:true,hitBoom:.8,aura:'stationVenom'},
  caneThrust:{name:'拐杖刀突刺',wind:.40,end:.93,reach:63,depth:15,damage:24,push:23,trigger:66,step:47,knock:true},
  widowSweep:{name:'黑寡婦掃腿',wind:.42,end:.99,reach:56,depth:32,damage:26,push:28,trigger:49,knock:true,hitBoom:1.1,aura:'widow'},
  tonyFlurry:{name:'百裂連踢',wind:.28,end:.93,reach:55,depth:18,damage:7,push:3,trigger:48,armor:true},
  tonyReaper:{name:'死神飛踢',wind:.54,end:1.05,reach:46,depth:17,damage:24,push:24,trigger:112,dash:390,knock:true,armor:true},

  ringSlash:{wind:.26,end:.62,reach:57,depth:19,damage:19,push:17,knock:true},
  ringCast:{wind:.23,end:.64,reach:164,depth:20,damage:21,push:11,points:130},
  airKick:{wind:.065,end:.25,reach:48,depth:19,damage:23,push:19,points:120,knock:true},

  counterPalm:{wind:.09,end:.39,reach:51,depth:17,damage:25,push:22,points:140,knock:true,step:140},
  lowSweep:{wind:.15,end:.48,reach:47,depth:16,damage:19,push:15,points:105,knock:true},
  diveKick:{wind:.24,end:.60,reach:52,depth:18,damage:24,push:22,points:130,knock:true,step:170},
  doublePalm:{wind:.39,end:.76,reach:52,depth:22,damage:31,push:32,points:180,knock:true},
  heroThrow:{wind:.14,end:.61,reach:30,depth:14,damage:30,push:40,points:160,knock:true},

  jab:   { wind: .065, end: .245, reach: 29, depth: 16, damage: 10, push: 3, points: 65 },
  cross: { wind: .075, end: .265, reach: 33, depth: 16, damage: 12, push: 5, points: 85 },
  hook:  { wind: .105, end: .34, reach: 38, depth: 18, damage: 17, push: 22, points: 120, knock: true },
  kick:  { wind: .14, end: .44, reach: 45, depth: 17, damage: 18, push: 24, points: 100, knock: true },
  spin:  { wind: .16, end: .68, reach: 52, depth: 26, damage: 25, push: 26, points: 155, knock: true },
  groundClaw: { name:'裂地光爪',wind:.21,end:.57,depth:15,damage:21,push:12,points:135,knock:true },
  uppercut: { name:'昇龍拳',wind:.18,end:.72,reach:66,depth:34,damage:34,push:30,points:190,knock:true },
  royalFlurry: { name:'百裂拳',wind:.31,end:.94,reach:44,depth:19,damage:15,push:7,trigger:41,combo:true,armor:true },
  palm: { name:'鬥氣掌波',wind:.62,end:1.12,reach:198,depth:16,damage:26,push:19,trigger:157,knock:true,armor:true },
  thug:  { wind: .37, end: .64, reach: 29, depth: 14, damage: 8, push: 12 },
  rush:  { wind: .27, end: .59, reach: 34, depth: 15, damage: 10, push: 14 },
  slam:  { wind: .58, end: .94, reach: 46, depth: 20, damage: 18, push: 23, knock: true },
  sweep: { wind: .58, end: 1.03, reach: 81, depth: 17, damage: 15, push: 21, armor: true },
  batSmash: { wind: .70, end: 1.23, reach: 57, depth: 24, damage: 24, push: 28, knock: true, armor: true },
  elbow:   { name:'肘擊', wind:.32, end:.68, reach:34, depth:17, damage:16, push:16, trigger:29 },
  flyKick: { name:'飛踢', wind:.54, end:1.00, reach:35, depth:16, damage:21, push:25, trigger:74, dash:275, lift:20, knock:true, armor:true },
  clawRush:{ name:'爪牙突刺', wind:.62, end:1.02, reach:33, depth:13, damage:22, push:22, trigger:101, dash:460, armor:true },
  belly:   { name:'肚頂', wind:.44, end:.88, reach:38, depth:21, damage:17, push:35, trigger:53, dash:135, knock:true },
  dragonKick:{name:'神龍擺尾',wind:.43,end:.93,reach:71,depth:21,damage:21,push:24,trigger:61,knock:true},
  freightDash:{name:'爆衝突刺',wind:.68,end:1.21,reach:47,depth:17,damage:25,push:32,trigger:109,dash:475,knock:true,armor:true},
  vestThrow:{name:'抱摔投擲',wind:.39,end:1.13,reach:31,depth:16,damage:26,push:42,trigger:28,knock:true,armor:true},
  critical:{ name:'拳頭暴擊', wind:.68, end:1.18, reach:48, depth:18, damage:30, push:28, trigger:38, knock:true, armor:true },
  bayonet: { name:'刺刀突刺',wind:.37,end:.82,reach:49,depth:17,damage:21,push:18,trigger:42,dash:120 },
  burst: { name:'機槍掃射',wind:.61,end:1.17,reach:255,depth:15,damage:15,push:12,armor:true }
};
const bosses = {
  boss:  {name:'鐵門鯊', hp:153, move:'slam', reach:37, speed:52, recovery:.56,rate:1.12,guard:.08},
  chain: {name:'鏈條手', hp:172, move:'sweep', reach:68, speed:68, recovery:.65,rate:1.14,guard:.10},
  bat:   {name:'鋁棒手', hp:195, move:'batSmash', reach:45, speed:49, recovery:.72,rate:1.14,guard:.12},
  flattop:{name:'平頭鬥士', hp:205, moves:['elbow','flyKick'], height:75, speed:76, recovery:.55,rate:1.18,guard:.12},
  mask:  {name:'面具爪手', hp:188, moves:['clawRush'], height:69, speed:93, recovery:.61,rate:1.19,guard:.10},
  grin:  {name:'笑面壯漢', hp:238, moves:['belly','critical'], height:72, speed:54, recovery:.73,rate:1.17,guard:.15},
  ring:{name:'雙戰輪女鬥士',hp:172,moves:['ringCast','ringSlash','ringSlash'],height:71,speed:88,recovery:.85,rate:1,guard:.12},
  gentleman:{name:'背心紳士',hp:196,moves:['dragonKick','freightDash','vestThrow'],height:89,width:1.18,speed:63,recovery:.68,rate:1.08,guard:.12},
  rambo: {name:'藍波',hp:275,move:'bayonet',height:82,speed:63,recovery:.52,rate:1.20,guard:.17},
  mamba:{name:'金曼巴',hp:191,moves:['mambaFlurry','venomKick'],height:68,speed:93,recovery:.45,guard:.12},
  cane:{name:'拐杖伯',hp:216,moves:['caneThrust','widowSweep'],height:67,speed:64,recovery:.59,guard:.18},
  tony:{name:'死神東尼',hp:224,moves:['tonyFlurry','tonyReaper'],height:73,speed:53,recovery:.74,rate:1,guard:.13},
  champion: {name:'赤膊拳王',hp:350,move:'royalFlurry',height:62*200/180,width:1.23,speed:101,recovery:.29,rate:1.38,guard:.28}
};
const waves = [
  { label: '福安街騎樓', trigger: 135, left: 31, right: 407, medic: 325,
    foes: [['thug',319,177,42],['thug',389,222,42],['rush',52,237,34]] },
  { label: '華興市場', trigger: 500, left: 420, right: 838, medic: 772,
    foes: [['rush',720,176,36],['thug',793,218,44],['thug',445,232,44],['rush',825,241,36]] },
  { label: '大豐修車廠', trigger: 925, left: 855, right: 1300, medic: 1265,
    foes: [['boss',1162,188],['thug',1244,222],['rush',878,238]] },
  { label: '市場後巷', trigger: 1400, left: 1330, right: 1795, medic: 1760,
    foes: [['chain',1635,196],['rush',1710,232]] },
  { label: '高架橋下', trigger: 1880, left: 1815, right: 2320, medic: 2260,
    foes: [['bat',2165,203],['thug',2235,231]] },
  { label: '貨運集散場', trigger: 2390, left: 2330, right: 2790, medic: 2730,
    foes: [['flattop',2585,204],['rush',2680,234]], after:[['gentleman',2715,205],['ring',2625,228]] },
  { label: '停電地下道', trigger: 2850, left: 2805, right: 3260, medic: 3200,
    foes: [['mask',3085,192]] },
  { label: '廟埕夜市', trigger: 3320, left: 3285, right: 3736,medic:3695,
    foes: [['grin',3530,206],['thug',3620,230]] },
  { label: '河岸封鎖線', trigger: 3810,left:3765,right:4296,medic:4250,
    foes: [['rambo',4170,205],['grin',4055,175,138],['chain',3880,236,119]] },
  {label:'市府轉運站入口',trigger:4375,left:4325,right:4778,medic:4756,
    foes:[['mamba',4598,206]]},
  {label:'市府轉運站大廳',trigger:4855,left:4805,right:5258,medic:5238,
    foes:[['cane',5065,207]]},
  {label:'霓虹酒店',trigger:5335,left:5285,right:5738,medic:5710,
    foes:[['tony',5585,205],['tonyGuardA',5525,184],['tonyGuardB',5655,219],['tonyGuardC',5690,237]]},
  {label:'天台武館',trigger:5820,left:5765,right:6276,foes:[['champion',6120,203]]}
];
const palettes = {
  player:['#152235','#286d72','#64d6c0','#a3fae0','#d58c6c','#ffc995','#302b3d','#edd8b6'],
  thug:  ['#241d31','#694053','#ab5966','#e68e88','#985752','#f1a67c','#472a3d','#e4c49c'],
  rush:  ['#26202b','#6f4c3c','#bb7f45','#f5ba67','#aa6550','#ffc192','#392837','#f4d49a'],
  boss:  ['#211d2e','#554866','#886589','#bd8caf','#ad665e','#edac8a','#472e42','#f5d181']
};
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const moveTo = (n, goal, speed) => n + clamp(goal - n, -speed, speed);
const newMoveKeys={Sweep:'lowSweep',Dive:'diveKick',Palm:'doublePalm',Grab:'heroThrow'};
let selectedHero='ahTing';
let mode = 'title', player, foes, drops, motes, waveIndex, arena, score, camera, cueTime;
let impact = null;
let bossWaves = [], arenaPhase=0;
let groundClaws=[], rings=[], clawCooldown=0;
let lives = STARTING_LIVES;
let time = 0, hitstop = 0, shake = 0, best = 0, attackTurn = 0, audio, soundOn = true;
try { best = Number(localStorage.getItem('rainy-street-best')) || 0; } catch {}

function fighter(kind,x,y,index=0,health) {
  const baseHp=health??bosses[kind]?.hp??{player:100,thug:36,rush:30,tonyGuardA:35,tonyGuardB:43,tonyGuardC:36}[kind];
  const hp=kind==='player'?baseHp:Math.round(baseHp*difficulty.hp);
  return {kind,x,y,hp,max:hp,index,face:1,attack:null,stun:0,down:0,inv:0,step:0,walk:false,run:false,gaitDistance:0,
    dodge:0,dodgeWait:0,dodgeX:0,dodgeY:0,rest:.35+index*.14,push:0,flash:0,fade:0,
    ringCatch:0,airTime:0,airDirection:0,airKickUsed:false,walkDistance:0,guardTime:0,guardFlash:0,counterTime:0,hurtTime:0,hurtLength:0,hurtKind:null,throwTime:0,
    combo:0,comboTime:0,buffer:null,moveIndex:0,burstIn:kind==='rambo'?1.1:0,entry:kind==='player'?0:.29+index*.12};
}
function reset() {
  lives=STARTING_LIVES; checkpoint=null;
  player = fighter('player',76,208);
  player.hero=selectedHero;
  for(const [key,label] of [['KeyK',selectedHero==='ato'?'雷鷹':'昇龍拳'],['KeyM',selectedHero==='ato'?'翻身踢':'旋風腿']]){
    const button=document.querySelector('[data-key="'+key+'"]');
    if(button)button.textContent=label;
  }
  byId('playerName').textContent=heroNames[selectedHero];
  foes = []; drops = []; motes = []; fx = [];
  waveIndex = 0; arena = null; camera = 0; score = 0; hitstop = 0; shake = 0; attackTurn = 0;
  arenaPhase=0;
  impact=null; bossWaves=[];groundClaws=[];rings=[];clawCooldown=0; cueTime = 0; ui.cue.hidden = true; pendingKey=null; keys.clear(); touchKeys.clear(); padKeys.clear(); lastDirectionAt=-Infinity; guardHeld=0; releaseStick(); updateHud();
}
function updateHud() {
  function meter(el, value) {
    el.firstElementChild.style.width = value + '%';
    el.setAttribute('aria-valuenow', value);
  }
  meter(ui.health, player.hp);
  ui.lives.textContent='×'+lives;
  ui.score.textContent = String(score).padStart(6,'0');
  ui.stageProgress.textContent=waveIndex?`第 ${waveIndex}／${waves.length} 段　${waves[waveIndex-1].label}`:'十段街頭戰鬥';
  const activeBosses=foes.filter(f=>bosses[f.kind]&&f.hp>0);
  const boss=activeBosses[0];
  ui.bossRow.hidden = !boss;
  ui.bossRow.classList.toggle('championship',boss?.kind==='champion');
  if (boss) {
    const duo=arenaPhase===1&&arena?.after?.some(([kind])=>kind==='ring');
    const hp=duo?activeBosses.reduce((total,f)=>total+f.hp,0):boss.hp;
    const maximum=duo?Math.round(bosses.gentleman.hp*difficulty.hp)+Math.round(bosses.ring.hp*difficulty.hp):boss.max;
    ui.bossName.textContent=duo?'背心紳士／雙戰輪女鬥士':bosses[boss.kind].name;
    meter(ui.bossHealth,Math.ceil(100*hp/maximum));
  }
}
function notice(text, seconds=1.8) {
  ui.cue.textContent=text; ui.cue.hidden=false; cueTime=seconds;
}
function overlay(next,title,subtitle,button) {
  mode=next; document.body.dataset.mode=mode; keys.clear(); touchKeys.clear(); padKeys.clear(); lastDirectionAt=-Infinity; guardHeld=0; releaseStick(); pendingKey=null;
  ui.title.textContent=title; ui.subtitle.textContent=subtitle; ui.action.textContent=button;
  ui.overlay.hidden=false;
  document.body.dataset.continue=String(continuePending);
  byId('continueChoices').hidden=!continuePending;
  ui.action.hidden=continuePending;
  if(continuePending)byId('continueYes').focus({preventScroll:true});
  else if(next!=='title')ui.action.focus({preventScroll:true});
}
function startOrResume() {
  if (mode === 'play'||continuePending) return;
  unlockAudio();
  if(mode!=='pause'){
    const value=byId('difficultySelect').value;
    difficulty=Object.hasOwn(difficultyProfiles,value)?difficultyProfiles[value]:difficultyProfiles.normal;
  }
  if (mode !== 'pause') { selectedHero=Object.hasOwn(heroNames,byId('heroSelect').value)?byId('heroSelect').value:'ahTing'; reset(); notice('往右走，穿過福安街騎樓',2.5); }
  mode='play'; document.body.dataset.mode=mode; ui.overlay.hidden=true; ui.action.blur();
}
function captureCheckpoint(){
  checkpoint={x:arena.left+34,score,foes:foes.map(({kind,x,y,max})=>({kind,x,y,max}))};
}
function answerContinue(accept){
  if(!continuePending||mode!=='lose')return;
  continuePending=false;
  if(!accept){end(false);return;}
  unlockAudio();
  const active=arena&&checkpoint;
  const spawn=active?checkpoint.x:player.x;
  if(active){
    score=checkpoint.score;
    foes=checkpoint.foes.map(({kind,x,y,max},i)=>{
      const f=fighter(kind,x,y,i);
      f.hp=f.max=max;
      return f;
    });
  }
  lives=STARTING_LIVES;
  player=fighter('player',spawn,208);
  player.hero=selectedHero;
  player.inv=2.5;
  camera=clamp(spawn-W*.35,0,WORLD-W);
  hitstop=0;shake=0;attackTurn=0;impact=null;
  motes=[];fx=[];bossWaves=[];groundClaws=[];rings=[];clawCooldown=0;
  mode='play';
  document.body.dataset.mode=mode;
  document.body.dataset.continue='false';
  byId('continueChoices').hidden=true;
  ui.action.hidden=false;
  ui.overlay.hidden=true;
  byId('continueYes').blur();
  updateHud();
  notice('接關成功　剩餘 '+lives+' 命',2);
}
function end(win) {
  if (score > best) {
    best=score;
    try { localStorage.setItem('rainy-street-best',String(best)); } catch {}
  }
  ui.cue.hidden=true;
  overlay(win?'win':'lose',win?'街口清空':'挑戰失敗','本局 '+score+' 分　最高 '+best+' 分','再玩一次');
  tone(win?'clear':'fall');
}
function togglePause() {
  if (mode==='play') overlay('pause','暫停','按 Esc／手把 Start 繼續，或點下方按鈕。','繼續遊戲');
  else if (mode==='pause') startOrResume();
}
function unlockAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!soundOn || !Audio) return;
    audio ||= new Audio();
    if (audio.state==='suspended') audio.resume().catch(()=>{});
  } catch {}
}
function tone(kind) {
  if (!soundOn || !audio || audio.state!=='running') return;
  const tones = {punch:[145,56,.09,'square'],kick:[104,37,.14,'triangle'],hurt:[84,33,.18,'sawtooth'],
    dodge:[220,96,.11,'triangle'],alert:[290,175,.12,'triangle'],clear:[440,665,.18,'triangle'],
    fall:[175,52,.27,'triangle'],heal:[415,740,.16,'triangle'],
    spin:[330,76,.23,'triangle'],qi:[180,690,.25,'triangle'],boom:[150,26,.38,'sawtooth']};
  const [from,to,duration,type]=tones[kind];
  const now=audio.currentTime, osc=audio.createOscillator(), gain=audio.createGain();
  osc.type=type; osc.frequency.setValueAtTime(from,now); osc.frequency.exponentialRampToValueAtTime(to,now+duration);
  gain.gain.setValueAtTime(.065,now); gain.gain.exponentialRampToValueAtTime(.001,now+duration);
  osc.connect(gain); gain.connect(audio.destination); osc.start(now); osc.stop(now+duration);
}
ui.action.addEventListener('click',startOrResume);
byId('continueYes').addEventListener('click',()=>answerContinue(true));
byId('continueNo').addEventListener('click',()=>answerContinue(false));
let autoFs=false;
ui.action.addEventListener('click',()=>{
  if(autoFs||!matchMedia('(hover:none) and (pointer:coarse)').matches) return;
  autoFs=true;
  if(!document.fullscreenElement&&!document.webkitFullscreenElement) toggleFullscreen();
});
document.querySelectorAll('.sound-btn').forEach(btn=>btn.addEventListener('click',()=>{
  soundOn=!soundOn;
  document.querySelectorAll('.sound-btn').forEach(b=>{b.textContent=soundOn?'音效開啟':'音效關閉';b.setAttribute('aria-pressed',String(soundOn));});
  if (soundOn) unlockAudio();
}));

const held = (...options) => options.some(key => keys.has(key));
function direction() {
  return [clamp(Number(held('ArrowRight','KeyD'))-Number(held('ArrowLeft','KeyA'))+stick.x+pad.x,-1,1),
    clamp(Number(held('ArrowDown','KeyS'))-Number(held('ArrowUp','KeyW'))+stick.y+pad.y,-1,1)];
}
function releaseStick() {
  const pointer=stick.pointer;
  stick.pointer=null; stick.x=0; stick.y=0; stick.sprint=false;
  joystick.style.setProperty('--stick-x','0px');
  joystick.style.setProperty('--stick-y','0px');
  joystick.classList.remove('active');
  joystick.style.left=joystick.style.top=joystick.style.bottom='';
  if(pointer!==null && stickZone.hasPointerCapture(pointer)) stickZone.releasePointerCapture(pointer);
}
function moveStick(event) {
  const dx=event.clientX-stick.cx, dy=event.clientY-stick.cy;
  const distance=Math.hypot(dx,dy), radius=stick.size*.36;
  stick.sprint=distance>=radius*1.65;
  const scale=distance>radius?radius/distance:1;
  joystick.style.setProperty('--stick-x',dx*scale+'px');
  joystick.style.setProperty('--stick-y',dy*scale+'px');
  if(distance<radius*.3){stick.x=0;stick.y=0;return;}
  const previousX=stick.x,previousY=stick.y;
  const octant=Math.round(Math.atan2(dy,dx)/(Math.PI/4));
  stick.x=Math.round(Math.cos(octant*Math.PI/4));
  stick.y=Math.round(Math.sin(octant*Math.PI/4));
  if(!previousX&&!previousY&&!(stick.x&&stick.y))tryDash(stick.x<0?'ArrowLeft':stick.x>0?'ArrowRight':stick.y<0?'ArrowUp':'ArrowDown');
}
function beginAttack(f, type) {
  f.attack={type,elapsed:0,landed:false,pulses:0};
}
function playerAttack(key){
  if(grabbingEnemy()||!player.hp||player.stun||player.down||player.dodge)return;
  const current=player.attack;
  if(current?.grabbed){
    if(key==='KeyJ'){current.throwRequested=true;current.elapsed=.39;}
    return;
  }
  if(player.airTime){
    if(key==='KeyJ'&&!player.airKickUsed&&player.airTime<.43){
      player.airKickUsed=true;
      beginAttack(player,'airKick');
    }
    return;
  }
  if(current){player.buffer=key;return;}
  if(key==='Jump'){
    const [dx]=direction();
    player.airTime=.001;
    player.airDirection=dx;
    player.airKickUsed=false;
    if(dx)player.face=dx;
    player.guardTime=0;
    return;
  }
  if(key==='Guard'){player.guardTime=.16;return;}
  if(key==='KeyI'&&player.counterTime){
    player.guardTime=0;player.counterTime=0;
    beginAttack(player,'counterPalm');return;
  }
  player.guardTime=0;
  if(key==='Claw'){
    if(player.hero==='ato'||clawCooldown>0)return;
    clawCooldown=1.5;
    beginAttack(player,'groundClaw');return;
  }
  if(newMoveKeys[key]){beginAttack(player,newMoveKeys[key]);return;}
  if(key==='KeyK'||key==='KeyM'||key==='KeyJ'){
    player.comboTime=0;
    const specials=player.hero==='ato'?{KeyK:'eagleKick',KeyM:'flipKick'}:{KeyK:'uppercut',KeyM:'spin'};
    beginAttack(player,specials[key]??'kick');return;
  }
  if(key==='KeyI'){
    player.combo=player.comboTime>0?(player.combo+1)%3:0;
    player.comboTime=.66;
    beginAttack(player,['jab','cross','hook'][player.combo]);
  }
}
function dodge() {
  if(grabbingEnemy()) return;
  if (!player.hp || player.stun || player.down || player.dodgeWait || player.airTime || player.attack?.grabbed) return;
  if(player.attack?.type==='uppercut' && player.attack.elapsed>=.115) return;
  const [x,y]=direction();
  player.dodgeX=x || (y===0 ? player.face : 0); player.dodgeY=y;
  player.guardTime=0;
  player.retreat=x===-player.face;
  player.dodge=.18; player.dodgeWait=.63; player.inv=Math.max(player.inv,.21);
  player.attack=null; player.buffer=null; player.comboTime=0;
  pendingKey=null;
  tone('dodge');
}
function flushPendingKey(){
  const key=pendingKey?.key;pendingKey=null;
  if(key)playerAttack(key);
}
function queueAction(key){
  const other=pendingKey?.key;
  const chord=other&&actionHeld(other)&&actionChords[[key,other].sort().join('')];
  if(chord){pendingKey=null;playerAttack(chord);return;}
  flushPendingKey();
  pendingKey={key,left:chordWindow};
}
function tryDash(tag){
  if(tag===lastDirection&&time-lastDirectionAt<=.27){lastDirectionAt=-Infinity;dodge();}
  else{lastDirection=tag;lastDirectionAt=time;}
}
function press(key){
  if(continuePending){
    if(key==='KeyY'||key==='KeyN')answerContinue(key==='KeyY');
    return;
  }
  if(key==='Escape'){togglePause();return;}
  if(key==='Enter'&&mode!=='play'){startOrResume();return;}
  if(mode!=='play'||keys.has(key))return;
  keys.add(key);
  if(chordKeys.has(key)){queueAction(key);return;}
  if(movementKeys.includes(key)){
    const tag=({KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp',KeyS:'ArrowDown'})[key]??key;
    const [dx,dy]=direction();
    if(!(dx&&dy))tryDash(tag);
  }
}
const gameKeys=new Set([...movementKeys,...chordKeys,'ShiftLeft','ShiftRight','Escape','Enter','KeyY','KeyN']);
window.addEventListener('keydown',event=>{
  if (!gameKeys.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code==='Enter' && (event.target instanceof HTMLButtonElement||event.target instanceof HTMLSelectElement)) return;
  if (mode==='play' || event.code==='Enter' || event.code==='Escape') event.preventDefault();
  if (!event.repeat) press(event.code);
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',()=>{keys.clear();touchKeys.clear();padKeys.clear();lastDirectionAt=-Infinity;guardHeld=0;releaseStick();if(mode==='play') togglePause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play') togglePause();});
stickZone.addEventListener('pointerdown',event=>{
  if(mode!=='play'||stick.pointer!==null) return;
  event.preventDefault();
  const size=joystick.getBoundingClientRect().width;
  if(getComputedStyle(joystick).position==='absolute'){
    // 手機：浮動搖桿，搖桿底座出現在拇指按下的位置
    const zone=stickZone.getBoundingClientRect(), half=size/2;
    const cx=clamp(event.clientX,zone.left+half,zone.right-half);
    const cy=clamp(event.clientY,zone.top+half,zone.bottom-half);
    joystick.style.left=(cx-zone.left-half)+'px';
    joystick.style.top=(cy-zone.top-half)+'px';
    joystick.style.bottom='auto';
    stick.cx=cx; stick.cy=cy;
  }else{
    const box=joystick.getBoundingClientRect();
    stick.cx=box.left+box.width/2; stick.cy=box.top+box.height/2;
  }
  stick.size=size; stick.pointer=event.pointerId;
  stickZone.setPointerCapture(event.pointerId);
  joystick.classList.add('active');
  moveStick(event);
});
stickZone.addEventListener('pointermove',event=>{if(event.pointerId===stick.pointer) moveStick(event);});
for(const name of ['pointerup','pointercancel','lostpointercapture']){
  stickZone.addEventListener(name,event=>{if(event.pointerId===stick.pointer) releaseStick();});
}
document.querySelectorAll('[data-key]').forEach(button=>{
  const key=button.dataset.key;
  const release=()=>{touchKeys.delete(key);button.classList.remove('held');};
  button.addEventListener('pointerdown',event=>{
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    button.classList.add('held');
    if(key==='Escape'){togglePause();return;}
    if(mode==='play'&&!touchKeys.has(key)){touchKeys.add(key);queueAction(key);}
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
  button.addEventListener('click',event=>{
    if(event.detail!==0)return;
    if(key==='Escape')togglePause();else if(mode==='play')playerAttack(key);
  });
});
const toastEl=byId('toast'); let toastTimer=0;
function showToast(text){
  toastEl.textContent=text; toastEl.hidden=false;
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>{toastEl.hidden=true;},2600);
}
function activePad(){
  let list;
  try{list=navigator.getGamepads?.()??[];}catch{return null;}
  for(const p of list) if(p&&p.connected) return p;
  return null;
}
// 標準手把配置：0=A/✕ 1=B/○ 2=X/□ 3=Y/△ 4=LB 5=RB 6=LT 7=RT 8=Back 9=Start 12-15=十字鍵
const PAD_BUTTONS={2:'KeyI',0:'KeyJ',5:'KeyK',3:'KeyM'};
function pollGamepad(){
  const gp=activePad();
  if(!gp){pad.x=0;pad.y=0;pad.id=null;pad.prev={};pad.sprint=false;padKeys.clear();return;}
  if(pad.id!==gp.index){pad.id=gp.index;pad.prev={};}
  const down=i=>Boolean(gp.buttons[i]&&gp.buttons[i].pressed);
  let x=0,y=0;
  const ax=gp.axes[0]||0, ay=gp.axes[1]||0;
  if(Math.hypot(ax,ay)>.4){
    const o=Math.round(Math.atan2(ay,ax)/(Math.PI/4));
    x=Math.round(Math.cos(o*Math.PI/4)); y=Math.round(Math.sin(o*Math.PI/4));
  }
  if(down(14)) x=-1; else if(down(15)) x=1;
  if(down(12)) y=-1; else if(down(13)) y=1;
  pad.x=x; pad.y=y; pad.sprint=down(10);
  const now={};
  for(let i=0;i<gp.buttons.length;i++) now[i]=down(i);
  for(const [i,key] of Object.entries(PAD_BUTTONS))if(!now[i])padKeys.delete(key);
  if(mode==='play'&&down(4))playerAttack('Guard');
  for(const i in now){
    if(!now[i]||pad.prev[i]) continue;
    const idx=Number(i);
    if(continuePending){
      if(idx===0||idx===1){answerContinue(idx===0);break;}
      continue;
    }
    if(idx===9||idx===8){ if(mode==='play') togglePause(); else startOrResume(); }
    else if(mode!=='play'){ if(idx<4) startOrResume(); }
    else if(idx===1) dodge();
    else if(PAD_BUTTONS[idx]){padKeys.add(PAD_BUTTONS[idx]);queueAction(PAD_BUTTONS[idx]);}
  }
  pad.prev=now;
}
window.addEventListener('gamepadconnected',e=>{
  const name=(e.gamepad.id||'').split('(')[0].trim().slice(0,30);
  showToast('🎮 已連接手把'+(name?'：'+name:''));
});
window.addEventListener('gamepaddisconnected',()=>{
  showToast('🎮 手把已中斷');
  if(mode==='play') togglePause();
});
function feedback(level){
  try{
    if(navigator.vibrate) navigator.vibrate(level===2?70:level===1?35:15);
    const gp=activePad();
    const act=gp&&(gp.vibrationActuator||(gp.hapticActuators&&gp.hapticActuators[0]));
    if(act&&act.playEffect){
      const r=act.playEffect('dual-rumble',{startDelay:0,duration:level===2?160:level===1?90:50,
        weakMagnitude:level?.6:.3,strongMagnitude:level===2?.9:level===1?.5:.15});
      if(r&&r.catch) r.catch(()=>{});
    }
  }catch{}
}
const docEl=document.documentElement;
const canFullscreen=Boolean(docEl.requestFullscreen||docEl.webkitRequestFullscreen);
function toggleFullscreen(){
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement){
      (document.exitFullscreen||document.webkitExitFullscreen).call(document);
      if(screen.orientation&&screen.orientation.unlock) screen.orientation.unlock();
    }else{
      const req=docEl.requestFullscreen||docEl.webkitRequestFullscreen;
      if(!req) return;
      Promise.resolve(req.call(docEl))
        .then(()=>{if(screen.orientation&&screen.orientation.lock) return screen.orientation.lock('landscape');})
        .catch(()=>{});
    }
  }catch{}
}
document.querySelectorAll('.fs-btn').forEach(btn=>{
  if(!canFullscreen){btn.hidden=true;return;}
  btn.addEventListener('click',toggleFullscreen);
});
const portraitPhone=matchMedia('(hover:none) and (pointer:coarse) and (orientation:portrait)');
const onTurn=e=>{if(e.matches&&mode==='play') togglePause();};
if(portraitPhone.addEventListener) portraitPhone.addEventListener('change',onTurn); else if(portraitPhone.addListener) portraitPhone.addListener(onTurn);
const syncFsLabel=()=>{
  const on=Boolean(document.fullscreenElement||document.webkitFullscreenElement);
  document.querySelectorAll('.fs-btn').forEach(b=>{b.textContent=on?'離開全螢幕':'全螢幕';});
};
document.addEventListener('fullscreenchange',syncFsLabel);
document.addEventListener('webkitfullscreenchange',syncFsLabel);
if(/iPhone|iPod/.test(navigator.userAgent)&&!navigator.standalone){
  const hint=document.createElement('p'); hint.className='ios-hint';
  hint.textContent='iPhone：點 Safari 的分享鈕 →「加入主畫面」，從主畫面開啟即可全螢幕。';
  document.querySelector('.overlay-tools').after(hint);
}
document.addEventListener('contextmenu',e=>{if(matchMedia('(pointer:coarse)').matches) e.preventDefault();});

// ===== v5：頭目閃電環繞／爆破特效 =====
Object.assign(attacks.sweep,{bolt:'#7fd4ff'});
Object.assign(attacks.elbow,{bolt:'#ffe27a'});
Object.assign(attacks.flyKick,{bolt:'#ffe27a'});
Object.assign(attacks.clawRush,{bolt:'#c8a2ff'});
Object.assign(attacks.dragonKick,{bolt:'#ffd45a'});
Object.assign(attacks.royalFlurry,{bolt:'#b473ff'});
Object.assign(attacks.bayonet,{bolt:'#9fe8c8'});
Object.assign(attacks.palm,{bolt:'#b473ff',hitBoom:2,aura:'violet'});
Object.assign(attacks.slam,{land:.7});
Object.assign(attacks.batSmash,{land:1.2});
Object.assign(attacks.belly,{land:.8});
Object.assign(attacks.critical,{land:1.5});
Object.assign(attacks.vestThrow,{land:.5,hitBoom:1.6});
Object.assign(attacks.freightDash,{damage:35,hitBoom:1.4,aura:'gold'});
Object.assign(attacks.clawRush,{hitBoom:1.2,aura:'venom'});
Object.assign(attacks.burst,{hitBoom:.45});

function boltRng(seed){let n=(seed>>>0)||1;return()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};}
function mixHex(hex,amount){
  const v=parseInt(hex.slice(1),16), m=c=>Math.round(c+(255-c)*amount);
  return 'rgb('+m(v>>16)+','+m((v>>8)&255)+','+m(v&255)+')';
}
function boltPoints(x1,y1,x2,y2,rand,segments,jitter){
  const dx=x2-x1, dy=y2-y1, len=Math.hypot(dx,dy)||1, nx=-dy/len, ny=dx/len, pts=[[x1,y1]];
  for(let i=1;i<segments;i++){
    const t=i/segments, o=(rand()-.5)*2*jitter;
    pts.push([x1+dx*t+nx*o,y1+dy*t+ny*o]);
  }
  pts.push([x2,y2]);
  return pts;
}
function strokeBolt(pts,color,alpha){
  ctx.beginPath(); ctx.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++) ctx.lineTo(pts[i][0],pts[i][1]);
  ctx.globalAlpha=alpha*.32; ctx.strokeStyle=color; ctx.lineWidth=3.2; ctx.stroke();
  ctx.globalAlpha=alpha; ctx.strokeStyle=mixHex(color,.4); ctx.lineWidth=1; ctx.stroke();
}
function paintBossLightning(x,y,height,d,a,spec,kind){
  const color=spec.bolt;
  const charge=Math.min(1,a.elapsed/spec.wind), after=a.elapsed>spec.wind;
  const fade=after?clamp(1-(a.elapsed-spec.wind)/Math.max(.2,spec.end-spec.wind),0,1):1;
  const power=(after?1:.35+.65*charge)*Math.max(.3,fade);
  const rand=boltRng(Math.floor(time*26)*977+kind.length*131);
  const cx=x, cy=y-height*.5, rx=12+height*.06, ry=height*.5;
  ctx.save();
  ctx.globalCompositeOperation='lighter'; ctx.lineJoin='miter'; ctx.lineCap='round';
  ctx.globalAlpha=.14*power; ctx.strokeStyle=color; ctx.lineWidth=2;
  ctx.beginPath(); ctx.ellipse(cx,cy,rx+7,ry+5,0,0,6.2832); ctx.stroke();
  const n=Math.round(4+6*power);
  for(let i=0;i<n;i++){
    const ang=rand()*6.2832, c=Math.cos(ang), s=Math.sin(ang), out=1.2+rand()*.6;
    strokeBolt(boltPoints(cx+c*rx*.7,cy+s*ry*.8,cx+c*rx*out+(rand()-.5)*6,cy+s*ry*out,rand,4,3.2),color,.9*power);
  }
  if(after&&fade>.15){
    const tx=x+d*spec.reach*.9;
    for(let i=0;i<2;i++) strokeBolt(boltPoints(cx+d*8,cy+(rand()-.5)*10,tx,cy+(rand()-.5)*18,rand,6,5),color,fade);
  }
  ctx.restore();
}
function zapTip(f,spec){
  if(!spec.bolt||!bosses[f.kind]) return;
  const h=(bosses[f.kind].height??70)*.5;
  fx.push({type:'zap',x:f.x+f.face*spec.reach*.85,y:f.y-h,age:0,life:.28,color:spec.bolt,seed:(Math.random()*1e6)|0});
}
const auraColors={
  gold:['#fff1a0','#ffb32e','#e85811','#a33b0f'],
  venom:['#f0ffff','#bcecff','#a1ff5a','#278544'],
  violet:['#f4caff','#b85dff','#6e32bb','#20152d'],
  thunder:['#efffff','#6fe8ff','#7468ff','#282655'],
  stationVenom:['#f4ffad','#b4ed5d','#43a930','#143823'],
  widow:['#ffd6c7','#ea5250','#5c3548','#110e16']
};
const easeOut=t=>1-(1-clamp(t,0,1))**3;
function auraSparks(x,y,face,colors,count){
  for(let i=0;i<count;i++){
    motes.push({x,y,vx:-face*(35+Math.random()*115),vy:-18-Math.random()*66,
      life:.22+Math.random()*.32,color:colors[i%colors.length],size:i%3?2:3,g:110,streak:true,glow:true});
  }
}
function auraLaunch(x,y,face,theme,large=true){
  const colors=auraColors[theme];
  fx.push({type:'auraRings',x,y,age:0,life:.43,colors,size:large?68:45});
  auraSparks(x,y-3,face,colors,large?16:7);
  shake=Math.max(shake,large?3.5:1.6);
}
function explosion(x,y,p,theme){
  fx.push({type:'boom',x,y,age:0,life:.34+.12*p,p,colors:auraColors[theme]});
  const cols=auraColors[theme]??['#ffd27a','#f5993a','#ef6a2c','#c4491c'], n=Math.round(10+14*p);
  for(let i=0;i<n;i++){
    const ang=Math.random()*6.2832, sp=50+Math.random()*(110+60*p);
    motes.push({x,y:y-10,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp*.8-30,life:.22+Math.random()*.4,
      color:cols[i%4],size:i%3?2:3,g:230,streak:true});
  }
  shake=Math.max(shake,2+3*p);
  if(p>=.8) tone('boom');
}
function bossLand(f,type,spec){
  if(!bosses[f.kind]) return;
  if(spec.land) explosion(f.x+f.face*spec.reach*.88,f.y,spec.land);
  zapTip(f,spec);
}
function paintBossFx(e){
  const t=e.age/e.life, x=e.x-camera, y=e.y, fade=1-t;
  ctx.save();
  if(e.type==='auraRings'){
    for(let i=0;i<2;i++){
      const phase=clamp((t-i*.15)/(1-i*.15),0,1);
      if(!phase)continue;
      const radius=5+e.size*easeOut(phase);
      ctx.globalAlpha=(1-phase)*.8;
      ctx.strokeStyle=e.colors[i===0?0:2];ctx.lineWidth=2.2-phase;
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.25,0,0,Math.PI*2);ctx.stroke();
    }
  }else if(e.type==='boom'){
    const colors=e.colors??['#ffc766','#ffb35c','#ef7f2e','#c4491c'];
    const r=(10+30*e.p)*(.35+t*.9), cy=y-r*.6;
    ctx.globalAlpha=fade*.8; ctx.strokeStyle=colors[1]; ctx.lineWidth=2.5*fade+.8;
    ctx.beginPath(); ctx.ellipse(x,y,r*1.5,r*.42,0,0,6.2832); ctx.stroke();
    ctx.globalAlpha=fade*.7; ctx.fillStyle=colors[3];
    ctx.beginPath(); ctx.arc(x,cy,r,0,6.2832); ctx.fill();
    ctx.globalAlpha=fade*.8; ctx.fillStyle=colors[2];
    ctx.beginPath(); ctx.arc(x,cy,r*.72,0,6.2832); ctx.fill();
    ctx.globalAlpha=fade*.85; ctx.fillStyle=colors[0];
    ctx.beginPath(); ctx.arc(x,cy,r*.42*(1-t*.5),0,6.2832); ctx.fill();
    const rand=boltRng(Math.floor(e.x*7+e.y));
    ctx.globalAlpha=fade*.75; ctx.fillStyle=colors[1];
    for(let i=0;i<7;i++){
      const ang=-Math.PI/2+(i-3)*.42+(rand()-.5)*.25, len=r*(1.15+rand()*.5);
      const px=Math.cos(ang), py=Math.sin(ang);
      ctx.beginPath();
      ctx.moveTo(x+px*r*.55-py*3,cy+py*r*.55+px*3);
      ctx.lineTo(x+px*len,cy+py*len);
      ctx.lineTo(x+px*r*.55+py*3,cy+py*r*.55-px*3);
      ctx.fill();
    }
  }else{
    ctx.globalCompositeOperation='lighter'; ctx.lineJoin='miter'; ctx.lineCap='round';
    const rand=boltRng(e.seed);
    for(let i=0;i<8;i++){
      const ang=rand()*6.2832, len=8+t*30*(.6+rand()*.6);
      strokeBolt(boltPoints(x,y,x+Math.cos(ang)*len,y+Math.sin(ang)*len*.8,rand,4,3),e.color,fade);
    }
  }
  ctx.restore();
}

// ===== v3：昇龍拳爆破特效 =====
let fx=[];
function uppercutBlast(f){
  const x=f.x+f.face*30, y=f.y;
  fx.push({type:'blast',x,y,age:0,life:.55});
  fx.push({type:'ring',x,y,age:0,life:.42});
  fx.push({type:'ring',x,y,age:-.07,life:.42});
  const cols=['#ffe2a0','#f5ba67','#e2874d','#d9602e','#ffd380'];
  for(let i=0;i<58;i++){
    const ang=-Math.PI/2+(Math.random()-.5)*Math.PI*1.5, sp=70+Math.random()*210;
    motes.push({x:x+(Math.random()-.5)*16,y:y-12,vx:Math.cos(ang)*sp+f.face*30,vy:Math.sin(ang)*sp,
      life:.3+Math.random()*.45,color:cols[i%cols.length],size:i%5===0?4:i%2?3:2,g:280,glow:true,streak:true});
  }
  for(let i=0;i<22;i++){
    motes.push({x:x+(Math.random()-.5)*60,y:y-6-Math.random()*10,vx:(Math.random()-.5)*50,vy:-(30+Math.random()*80),
      life:.6+Math.random()*.5,color:'#ffb35c',size:2,g:-25,glow:true});
  }
  shake=Math.max(shake,7); hitstop=Math.max(hitstop,.05);
  tone('boom'); feedback(1);
}
function freightFlash(f,ignition){
  const x=f.x-f.face*12,y=f.y-2;
  if(ignition){
    fx.push({type:'freightFire',x,y,age:0,life:.38});
    shake=Math.max(shake,5);
    tone('boom');
  }
  for(let i=0;i<(ignition?22:5);i++){
    motes.push({x,y,vx:-f.face*(28+Math.random()*170),vy:-30-Math.random()*135,
      life:.18+Math.random()*.30,color:['#ffe2a0','#ffd070','#ec7334','#be472d'][i%4],size:2+i%3,g:240,glow:true,streak:true});
  }
}
function paintFx(){
  for(const e of fx){
    if(e.age<0) continue;
    if(e.type==='boom'||e.type==='zap'||e.type==='auraRings'){paintBossFx(e);continue;}
    const t=e.age/e.life, x=e.x-camera, y=e.y;
    ctx.save(); ctx.globalCompositeOperation='lighter';
    if(e.type==='freightFire'){
      const fade=1-t,r=8+t*36;
      ctx.globalAlpha=fade*.9;
      poly([[x-r,y],[x-r*.66,y-13],[x-r*.45,y-7],[x-r*.2,y-34*fade],
        [x+r*.12,y-13],[x+r*.5,y-22*fade],[x+r*.67,y-6],[x+r,y]],'#e05c22');
      poly([[x-r*.52,y],[x-r*.24,y-10],[x,y-23*fade],[x+r*.19,y-7],[x+r*.48,y]],'#ffd37a');
      ctx.fillStyle='#ffcf7a';ctx.beginPath();ctx.ellipse(x,y-1,7*fade+2,2,0,0,6.2832);ctx.fill();
    }else if(e.type==='ring'){
      const r=16+t*(attacks.uppercut.reach+14);
      ctx.globalAlpha=(1-t)*.9; ctx.strokeStyle='#ffd380'; ctx.lineWidth=3*(1-t)+1;
      ctx.beginPath(); ctx.ellipse(x,y,r,r*.3,0,0,Math.PI*2); ctx.stroke();
      ctx.globalAlpha=(1-t)*.55; ctx.strokeStyle='#fff7d5'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.ellipse(x,y,r*.74,r*.22,0,0,Math.PI*2); ctx.stroke();
    }else if(e.type==='blast'){
      const rise=Math.min(1,t*4), fade=1-t, h=25*rise, w=(20+32*t)*fade+3;
      ctx.globalAlpha=fade*.8;
      poly([[x-w,y],[x-w*.65,y-h*.5],[x-w*.3,y-h*.95],[x+w*.15,y-h],[x+w*.75,y-h*.55],[x+w,y]],'#c4491c');
      ctx.globalAlpha=fade*.6;
      poly([[x-w*.62,y],[x-w*.34,y-h*.5],[x-w*.05,y-h*.82],[x+w*.4,y-h*.45],[x+w*.62,y]],'#f08a2e');
      ctx.globalAlpha=fade*.45;
      poly([[x-w*.3,y],[x-w*.14,y-h*.4],[x+w*.05,y-h*.6],[x+w*.3,y]],'#ffd380');
      if(t<.3){
        ctx.globalAlpha=(1-t/.3)*.4; ctx.fillStyle='#f5a24c';
        ctx.beginPath(); ctx.arc(x,y-14,14+t*110,0,Math.PI*2); ctx.fill();
      }
      if(t<.12){
        ctx.globalAlpha=(1-t/.12)*.14; ctx.fillStyle='#ffb86b'; ctx.fillRect(0,0,W,H);
      }
    }
    ctx.restore();
  }
}

function burst(target,power) {
  const colors=['#ffd9a0','#f5ba67','#ef7a3c','#e35862'];
  for (let i=0;i<(power?15:9);i++) {
    const angle=Math.random()*Math.PI*2, speed=40+Math.random()*110;
    motes.push({x:target.x,y:target.y-24,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
      life:.14+Math.random()*.2,color:colors[i%colors.length],size:i%3===0?3:2,g:150,streak:true});
  }
}
function canHit(target) {
  return target.hp>0 && !target.inv && !target.down && !target.entry;
}
function damage(f,target,spec,face=f.face) {
  const boss=bosses[target.kind], attack=target.attack?.type;
  const armored=attack==='slam' || attacks[attack]?.armor;
  if(target.guardTime && !target.down && face===-target.face){
    target.guardFlash=.18;
    target.counterTime=.52;
    target.inv=Math.max(target.inv,.13);
    impact={x:target.x+target.face*11,y:target.y-40,age:0,power:false};
    tone('dodge');
    return;
  }
  const amount=Math.max(1,Math.round(spec.damage*(1-(boss?.guard??0))*(bosses[f.kind]?1.12:1)*(target.kind==='player'?difficulty.damage:1)));
  target.hp=Math.max(0,target.hp-amount);
  target.flash=.14; target.inv=target.kind==='player' ? .58 : .10;
  if (!armored || target.hp===0) {
    target.attack=null; target.buffer=null; target.comboTime=0;
    target.stun=boss ? .12 : .19;
    if (target.hp===0 || (spec.knock && !boss)) target.down=target.hp===0?.72:.49;
    target.push=face*spec.push*8; target.rest=Math.max(target.rest,.23);
    target.airTime=0;target.dodge=0;
    if(target===player){
      pendingKey=null;
      player.dodge=0;
      player.airTime=0;
      player.guardTime=0;
      player.counterTime=0;
      player.face=-face;
      const bodyHit=spec===attacks.belly || spec===attacks.freightDash || spec===attacks.critical;
      player.hurtKind=player.down?'fall':bodyHit?'body':'hit';
      if(bodyHit && !player.down) player.stun=.31;
      player.hurtLength=player.down||player.stun;
      player.hurtTime=player.hurtLength;
    }
  }
  if (f.kind==='player') score+=spec.points+(target.hp===0?(boss?2000:400):0);
  burst(target,spec.knock);
  impact={x:target.x-face*6,y:target.y-38,age:0,power:spec.knock};
  hitstop=Math.max(hitstop,spec.combo&&!spec.knock?.024:spec.knock?.075:.045);
  shake=spec.knock?4:2;
  tone(f.kind==='player'?(spec.knock?'kick':'punch'):'hurt');
  if(spec===attacks.doublePalm || spec===attacks.counterPalm) explosion(target.x,target.y-25,.75);
  if(target===player) feedback(spec.knock?2:1); else if(f.kind==='player'&&spec.knock) feedback(0);
  if(spec.hitBoom) explosion(target.x+face*4,target.y-14,spec.hitBoom,spec.aura);
  if(spec===attacks.eagleKick){
    hitstop=Math.max(hitstop,.065);
    fx.push({type:'auraRings',x:target.x,y:target.y,age:0,life:.38,size:57,colors:auraColors.thunder});
  }
  updateHud();
}
function advanceAttack(f,dt,targets) {
  const a=f.attack;
  if (!a) return;
  const spec=attacks[a.type];
  const rate=a.type==='burst'?1:bosses[f.kind]?.rate??1;
  const before=a.elapsed;
  a.elapsed+=dt*rate;
  const theme=(spec.dash&&a.type!=='venomKick')||a.type==='palm'?spec.aura:null;
  const launch=spec.wind-(a.type==='palm'?0:.19);
  if(theme&&before<launch&&a.elapsed>=launch)auraLaunch(f.x,f.y,f.face,theme);
  if(theme&&a.type!=='palm'&&a.elapsed>=launch&&a.elapsed<spec.wind+.14&&a.elapsed>=(a.nextAuraSpark??0)){
    auraSparks(f.x-f.face*18,f.y-28,f.face,auraColors[theme],3);
    if(theme==='venom')motes.push({x:f.x-f.face*8,y:f.y-33,vx:-f.face*16,vy:26,life:.24,color:'#a1ff5a',size:2,g:180,glow:true});
    a.nextAuraSpark=a.elapsed+.037;
  }
  if(a.type==='freightDash'&&a.elapsed>=spec.wind-.19&&a.elapsed<spec.wind+.08){
    if(!a.ignited){
      a.ignited=true;
      freightFlash(f,true);
    }else if(a.elapsed>=(a.nextSpark??spec.wind-.13)){
      a.nextSpark=a.elapsed+.045;
      freightFlash(f,false);
    }
  }
  if(a.type==='uppercut'){
    const advance=Math.max(0,Math.min(a.elapsed,.31)-Math.max(before,.115))*105;
    f.x=clamp(f.x+advance*f.face,arena?.left??24,arena?.right??WORLD-24);
    if(f.kind==='player' && a.elapsed>.1 && a.elapsed<.5 && Math.random()<.7){
      motes.push({x:f.x+f.face*(6+Math.random()*10),y:f.y-26-Math.random()*34,vx:f.face*(10+Math.random()*30),vy:-20-Math.random()*40,
        life:.18+Math.random()*.2,color:Math.random()<.5?'#ffd380':'#fff3c9',size:2+(Math.random()<.3?1:0),g:40,glow:true});
    }
  }
  if(spec.step && before<spec.wind){
    let step=(Math.min(a.elapsed,spec.wind)-before)*spec.step;
    if(a.type==='eagleKick'){
      for(const target of targets){
        const ahead=(target.x-f.x)*f.face;
        if(canHit(target)&&ahead>=0&&Math.abs(target.y-f.y)<=spec.depth){
          step=Math.min(step,Math.max(0,ahead-12));
        }
      }
    }
    f.x=clamp(f.x+step*f.face,arena?.left??24,arena?.right??WORLD-24);
  }
  if(spec.dash && !a.landed){
    const start=spec.wind-.19;
    const travelCurve=value=>theme?easeOut((value-start)/.19):clamp((value-start)/.19,0,1);
    const step=(travelCurve(a.elapsed)-travelCurve(before))*.19*spec.dash;
    const ahead=(player.x-f.x)*f.face;
    const travel=ahead>=0?Math.min(step,Math.max(0,ahead-13)):step;
    f.x=clamp(f.x+travel*f.face,arena?.left??24,arena?.right??WORLD-24);
  }
  if (!a.landed && a.elapsed>=spec.wind) {
    a.landed=true;
    bossLand(f,a.type,spec);
    if(a.type==='tonyFlurry'||a.type==='mambaFlurry'){
      // The individual contact beats are resolved below.
    }else if(a.type==='ringCast'){
      rings.push({owner:f,x:f.x+f.face*22,y:f.y,face:f.face,age:0,returning:false,hit:new Set()});
      tone('qi');
    }else if(a.type==='groundClaw'){
      groundClaws.push({owner:f,x:f.x,y:f.y,face:f.face,age:0,next:0,hit:new Set()});
      tone('qi');
    }else if(a.type==='palm'){
      bossWaves.push({owner:f,x:f.x+f.face*17,y:f.y,face:f.face,left:spec.reach,age:0,nextSpark:0});
      tone('qi');
    }else if(a.type==='burst'){
      f.burstIn=BURST_INTERVAL-spec.wind;
    }else if(a.type==='heroThrow'){
      a.grabbed=targets.filter(target=>canHit(target) && !target.attack?.grabbed &&
        (target.x-f.x)*f.face>=0 && Math.abs(target.x-f.x)<=spec.reach &&
        Math.abs(target.y-f.y)<=spec.depth).sort((left,right)=>Math.abs(left.x-f.x)-Math.abs(right.x-f.x))[0];
      if(a.grabbed){
        a.grabClock=0;
        a.grabbed.attack=null;
        a.grabbed.push=0;
      }
    }else if(a.type==='vestThrow'){
      const dx=(player.x-f.x)*f.face;
      if(canHit(player)&&dx>=0&&dx<=spec.reach&&Math.abs(player.y-f.y)<=spec.depth){
        a.grabbed=player;
        player.attack=null;player.buffer=null;player.dodge=0;pendingKey=null;
      }
    }else if(!spec.combo){
      const spin=a.type==='spin'||a.type==='flipKick';
      if(spin) tone('spin');
      for (const target of targets) {
        const gap=target.x-f.x, dx=spin?Math.abs(gap):gap*f.face;
        if(canHit(target) && dx>=(a.type==='uppercut'?-30:-5) && dx<=spec.reach && Math.abs(target.y-f.y)<=spec.depth){
          damage(f,target,spec,spin?(Math.sign(gap)||f.face):f.face);
        }
      }
      if(a.type==='uppercut' && f.kind==='player') uppercutBlast(f);
      if(a.type==='eagleKick'){
        auraLaunch(f.x+f.face*18,f.y,f.face,'thunder',false);
        shake=Math.max(shake,4);
      }
    }
  }
  if(a.type==='heroThrow'&&a.grabbed){
    const target=a.grabbed;
    target.x=clamp(f.x+f.face*21,arena?.left??24,arena?.right??WORLD-24);
    target.y=f.y;
    a.grabClock+=dt;
    if(a.throwRequested){
      damage(f,target,spec);
      target.down=Math.max(target.down,.45);
      target.throwTime=.36;
      target.push=f.face*spec.push*8;
      a.grabbed=null;
    }else if(a.grabClock>=.85){a.grabbed=null;}else a.elapsed=.22;
  }
  if(a.type==='vestThrow'&&a.grabbed){
    if(a.elapsed>=.78){
      damage(f,a.grabbed,spec);
      a.grabbed=null;
    }else{
      a.grabbed.x=f.x+f.face*18;
      a.grabbed.y=f.y;
    }
  }
  if((a.type==='tonyFlurry'||a.type==='mambaFlurry')&&a.landed&&a.pulses<5&&a.elapsed>=spec.wind+a.pulses*.092){
    const pulse=++a.pulses;
    const target=targets[0];
    if(target&&canHit(target)&&(target.x-f.x)*f.face>=-5&&(target.x-f.x)*f.face<=spec.reach&&Math.abs(target.y-f.y)<=spec.depth){
      damage(f,target,pulse===5?{...spec,damage:13,push:18,knock:true,...(a.type==='mambaFlurry'?{hitBoom:.85}:null)}:spec);
      if(pulse<5&&target.hp&&!target.guardFlash)target.inv=Math.min(target.inv,.07);
    }
  }
  if(spec.combo && a.landed && a.pulses<5 && a.elapsed>=spec.wind+a.pulses*.105){
    const finish=++a.pulses===5;
    zapTip(f,spec);
    const strike=finish?{...spec,damage:22,push:21,knock:true,hitBoom:1.2}:spec;
    for(const target of targets){
      const dx=(target.x-f.x)*f.face;
      if(canHit(target)&&dx>=-5&&dx<=strike.reach&&Math.abs(target.y-f.y)<=strike.depth){
        damage(f,target,strike);
      }
    }
  }
  if(a.type==='burst' && a.landed && a.pulses<3 && a.elapsed>=spec.wind+a.pulses*.15){
    a.pulses++;
    tone('kick');
    for(const target of targets){
      const dx=(target.x-f.x)*f.face;
      if(canHit(target) && dx>=0 && dx<=spec.reach && Math.abs(target.y-f.y)<=spec.depth) damage(f,target,spec);
    }
  }
  if (a.elapsed>=spec.end) {
    f.attack=null;
    if (f.kind==='player' && f.buffer) {
      const next=f.buffer; f.buffer=null; playerAttack(next);
    } else if (f.kind!=='player') f.rest=bosses[f.kind]?.recovery??.73;
  }
}
const clawSpacing=30, clawCount=6, clawInterval=.075, clawLifetime=.26;
function advanceGroundClaws(dt) {
  clawCooldown=Math.max(0,clawCooldown-dt);
  groundClaws=groundClaws.filter(claw=>{
    claw.age+=dt;
    while(claw.next<clawCount && claw.age>=claw.next*clawInterval){
      const distance=26+claw.next*clawSpacing;
      const x=claw.x+distance*claw.face;
      claw.next++;
      if(x<0||x>WORLD) continue;
      for(const target of foes){
        if(claw.hit.has(target)||!canHit(target)) continue;
        const gap=(target.x-x)*claw.face;
        if(gap < -15 || gap > 15 || Math.abs(target.y-claw.y)>attacks.groundClaw.depth) continue;
        claw.hit.add(target);
        damage(claw.owner,target,attacks.groundClaw,claw.face);
      }
    }
    return claw.age<(clawCount-1)*clawInterval+clawLifetime;
  });
}
function paintGroundClaws(){
  for(const claw of groundClaws){
    for(let i=0;i<claw.next;i++){
      const age=claw.age-i*clawInterval;
      if(age>=clawLifetime) continue;
      const worldX=claw.x+(26+i*clawSpacing)*claw.face;
      if(worldX<0||worldX>WORLD) continue;
      const x=worldX-camera, y=claw.y, d=claw.face;
      const rise=Math.min(1,.30+age/.06);
      ctx.save();
      ctx.globalAlpha=Math.min(1,(clawLifetime-age)/.13);
      ctx.shadowBlur=7;ctx.shadowColor='#ff711d';
      ctx.fillStyle='#cc3918';ctx.beginPath();ctx.ellipse(x,y,16,3,0,0,Math.PI*2);ctx.fill();
      rect(x-9,y-1,18,2,'#ffac4e');
      ctx.shadowBlur=0;
      for(let blade=0;blade<3;blade++){
        const base=x+(blade-1)*8*d;
        const flicker=1+.07*Math.sin(time*47+blade*2+i);
        const h=(blade===1?42:29)*rise*flicker;
        ctx.beginPath();ctx.moveTo(base-7*d,y);
        ctx.quadraticCurveTo(base-3*d,y-h*.48,base+12*d,y-h);
        ctx.quadraticCurveTo(base+7*d,y-h*.63,base+3*d,y-h*.17);
        ctx.lineTo(base+5*d,y);ctx.closePath();ctx.fillStyle='#f34e17';ctx.fill();
        ctx.beginPath();ctx.moveTo(base-4*d,y);
        ctx.quadraticCurveTo(base+1*d,y-h*.56,base+10*d,y-h*.8);
        ctx.quadraticCurveTo(base+5*d,y-h*.39,base+1*d,y);
        ctx.fillStyle='#ffb43e';ctx.fill();
        rect(base+2*d,y-h*.40,2,2,'#fff4bf');
      }
      for(let spark=0;spark<5;spark++){
        const drift=(age*83+spark*9)%26;
        rect(x+(spark-2)*4+d*drift*.45,y-4-drift,2,2,spark%2?'#ff922e':'#ffd583');
      }
      ctx.restore();
    }
  }
}
function advancePalmWaves(dt) {
  const spec=attacks.palm;
  bossWaves=bossWaves.filter(wave=>{
    wave.age+=dt;
    if(wave.age>=wave.nextSpark){
      auraSparks(wave.x-wave.face*12,wave.y-40,wave.face,auraColors.violet,3);
      wave.nextSpark+=.042;
    }
    const bounds=wave.face>0?WORLD-wave.x:wave.x;
    const step=Math.min(wave.left,286*dt,Math.max(0,bounds));
    const dx=(player.x-wave.x)*wave.face;
    if(dx>=-9&&dx<=step+9&&Math.abs(player.y-wave.y)<=spec.depth&&canHit(player)){
      damage(wave.owner,player,spec,wave.face);
      return false;
    }
    wave.x+=step*wave.face;
    wave.left-=step;
    const active=wave.left>0&&wave.x>0&&wave.x<WORLD;
    if(!active)auraLaunch(wave.x,wave.y,wave.face,'violet',false);
    return active;
  });
}
function tickFighter(f,dt) {
  const wasDown=f.down>0;
  for (const timer of ['stun','down','inv','dodgeWait','flash','rest','comboTime','entry','burstIn','guardTime','guardFlash','counterTime','hurtTime','throwTime','ringCatch'])
    f[timer]=Math.max(0,f[timer]-dt);
  if(f.kind==='player' && f.hp && wasDown && !f.down){
    f.hurtKind='getup';
    f.hurtTime=f.hurtLength=.22;
    f.stun=.22;
  }
  if (f.hp===0) f.fade+=dt;
  f.x+=f.push*dt; f.push=moveTo(f.push,0,dt*470); f.walk=false; f.run=false;
}
function advancePlayer(dt) {
  tickFighter(player,dt);
  if(grabbingEnemy()) return;
  if (!player.hp || player.down || player.stun) return;
  const [dx,dy]=direction();
  if(player.airTime){
    player.airTime+=dt;
    if(player.airTime<.46){
      player.x+=player.airDirection*132*dt;
      if(player.attack)advanceAttack(player,dt,foes);
    }
    if(player.airTime>=.55){player.airTime=0;player.attack=null;player.buffer=null;}
    return;
  }
  if(dx===-player.face&&dy>0&&!player.attack&&!player.dodge){
    guardHeld+=dt;
    if(guardHeld>=.12){player.guardTime=.15;return;}
  }else guardHeld=0;
  if (player.dodge>0) {
    player.dodge=Math.max(0,player.dodge-dt);
    player.x+=player.dodgeX*235*dt;
    player.y+=player.dodgeY*163*dt;
    return;
  }
  if (player.attack) { advanceAttack(player,dt,foes); return; }
  if(player.guardTime) return;
  if (dx && !(dx===-player.face&&dy>0)) player.face=dx;
  const diagonal=dx&&dy?.74:1;
  const running=actionHeld('ShiftLeft')||actionHeld('ShiftRight')||Boolean(pad.sprint)||stick.sprint===true;
  const speed=(player.hero==='ato'?1.12:1)*(running?1.43:1);
  const stepX=dx*108*dt*diagonal*speed, stepY=dy*76*dt*diagonal*speed;
  const x=clamp(player.x+stepX,arena?.left??24,arena?.right??WORLD-24);
  const y=clamp(player.y+stepY,BACK,FRONT);
  const distance=Math.hypot(x-player.x,y-player.y);
  player.x=x;
  player.y=y;
  player.walk=distance>1e-4;
  player.run=player.walk&&running;
  player.gaitDistance+=distance;
  if(player.hero==='ato'){
    // Eight frames cover one full left-right stride.
    player.walkDistance=player.walk?(player.walkDistance+distance)%80:0;
  }
}
function advanceEnemy(f,dt) {
  tickFighter(f,dt);
  if (!f.hp || f.down || f.stun || f.entry || !player.hp || player.attack?.grabbed===f) return;
  if(f.dodge){
    f.dodge=Math.max(0,f.dodge-dt);
    f.x+=f.dodgeX*145*dt;
    return;
  }
  if(f.airTime){
    f.airTime+=dt;
    f.x+=f.airDirection*85*dt;
    if(f.airTime>.55)f.airTime=0;
    return;
  }
  if (f.attack) {advanceAttack(f,dt,[player]);return;}
  if(f.guardTime)return;
  const boss=bosses[f.kind], fast=f.kind==='rush', dx=player.x-f.x, dy=player.y-f.y;
  const ranged=f.kind==='rambo';
  const fire=ranged && f.burstIn<=0 && Math.abs(dx)<=attacks.burst.reach;
  const palm=f.kind==='champion'&&f.burstIn<=0&&(Math.abs(dx)>52||f.moveIndex%3===2);
  const move=f.kind==='ring'?(Math.abs(dx)>56&&f.burstIn<=0?'ringCast':'ringSlash'):fire?'burst':palm?'palm':boss?.moves?.[f.moveIndex]??boss?.move??f.kind;
  const reach=move==='ringCast'?attacks.ringCast.reach:fire?attacks.burst.reach+1:attacks[move].trigger??boss?.reach??(fast?27:23);
  f.face=dx<0?-1:1;
  if(f.rest<=0&&Math.abs(dx)>reach+24&&Math.abs(dx)<140&&Math.abs(dy)<22&&Math.random()<dt*.24){
    f.airTime=.001;f.airDirection=f.face;f.rest=.85;return;
  }
  if(f.rest<=0&&player.attack&&!player.attack.landed&&Math.abs(dx)<47&&Math.abs(dy)<13&&Math.random()<dt*.42){
    f.dodge=.16;f.dodgeX=-f.face;f.inv=.16;f.rest=.87;return;
  }
  if(f.rest<=0&&player.attack&&!player.attack.landed&&Math.abs(dx)<60&&Math.abs(dy)<16&&Math.random()<dt*(boss?1.2:.42)){
    f.guardTime=.24;f.rest=.72;return;
  }
  if (Math.abs(dx)<reach && Math.abs(dy)<12 && f.rest<=0 && (fire||attackTurn<=0) && !player.down) {
    beginAttack(f,move);
    if(move==='ringCast')f.burstIn=2.4;
    if(f.kind==='champion'){f.moveIndex++;if(palm) f.burstIn=1.65;}
    if(boss?.moves) f.moveIndex=(f.moveIndex+1)%boss.moves.length;
    attackTurn=boss?.55:.36;
    if (boss) tone('alert');
    return;
  }
  const side=Math.abs(dx)>4 ? -f.face : f.index%2 ? 1 : -1;
  const spacing=fire?114:ranged&&Math.abs(dx)>63?72:f.rest>0?reach+4:reach-5;
  const desired=player.x+side*spacing;
  const running=Math.abs(dx)>reach+52;
  const speed=(boss?.speed??(fast?86:60))*(running?1.30:1)*difficulty.speed;
  const nextX=moveTo(f.x,desired,speed*dt);
  const lane=player.y+(Math.abs(dx)>reach+21 ? (f.index%2?12:-12) : 0);
  const nextY=moveTo(f.y,lane,speed*.65*dt);
  const distance=Math.hypot(nextX-f.x,nextY-f.y);
  f.walk=distance>.12;f.run=f.walk&&running;f.gaitDistance+=distance;
  f.x=nextX; f.y=nextY;
}
function loseLife() {
  lives--;
  if(lives===0){
    continuePending=true;
    ui.cue.hidden=true;
    updateHud();
    overlay('lose','是否要接關？','按 Y 從本場戰鬥開始，或按 N 結束挑戰。','');
    tone('fall');
    return;
  }
  const spawn=arena?arena.left+34:player.x;
  player=fighter('player',spawn,208);
  player.hero=selectedHero;
  player.inv=2.5;
  pendingKey=null;keys.clear();touchKeys.clear();padKeys.clear();lastDirectionAt=-Infinity;guardHeld=0;releaseStick();bossWaves=[];groundClaws=[];rings=[];clawCooldown=0;impact=null;
  updateHud();
  notice((heroNames[player.hero])+'回歸　剩餘 '+lives+' 命',2);
}
function grabbingEnemy(){
  return foes.find(f=>f.hp&&f.attack?.grabbed===player);
}
function update(dt) {
  if(pendingKey){
    pendingKey.left-=dt;
    if(pendingKey.left<=0) flushPendingKey();
  }
  if (hitstop>0) {hitstop-=dt;return;}
  shake=Math.max(0,shake-dt*35);
  if(impact){impact.age+=dt;if(impact.age>.16)impact=null;}
  attackTurn=Math.max(0,attackTurn-dt);
  if (cueTime>0) {cueTime-=dt;if(cueTime<=0) ui.cue.hidden=true;}
  advancePlayer(dt);
  advancePalmWaves(dt);
  advanceGroundClaws(dt);
  rings=rings.filter(ring=>{
    ring.age+=dt;
    if(ring.age>=.47)ring.returning=true;
    ring.x+=ring.face*(ring.returning?-290:318)*dt;
    if(!ring.returning){
      for(const target of ring.owner===player?foes:[player]){
        if(ring.hit.has(target)||!canHit(target)||Math.abs(target.x-ring.x)>13||Math.abs(target.y-ring.y)>attacks.ringCast.depth)continue;
        ring.hit.add(target);damage(ring.owner,target,attacks.ringCast,ring.face);
      }
    }
    const flying=ring.owner.hp>0&&ring.age<1.12&&(!ring.returning||(ring.x-ring.owner.x)*ring.face>19);
    if(!flying)ring.owner.ringCatch=.14;
    return flying;
  });
  if (arena) {
    foes.forEach(f=>advanceEnemy(f,dt));
    for (let i=0;i<foes.length;i++) for (let j=i+1;j<foes.length;j++) {
      const a=foes[i], b=foes[j], gap=b.x-a.x;
      if (!a.hp || !b.hp || a.down || b.down || Math.abs(a.y-b.y)>10 || Math.abs(gap)>=15) continue;
      const shift=(gap<0?-1:1)*(15-Math.abs(gap))*.14;
      if (!a.attack) a.x-=shift;
      if (!b.attack) b.x+=shift;
    }
  } else foes.forEach(f=>tickFighter(f,dt));
  for (const f of [player,...foes]) {
    f.x=clamp(f.x,arena?.left??24,arena?.right??WORLD-24);
    f.y=clamp(f.y,BACK,FRONT);
    if (f.walk) f.step+=dt*(f.kind==='player'?16:13);
  }
  for (const drop of drops) {
    if (player.hp>0 && player.hp<player.max && Math.abs(player.x-drop.x)<16 && Math.abs(player.y-drop.y)<13) {
      drop.used=true; player.hp=Math.min(player.max,player.hp+30); updateHud(); tone('heal'); notice('急救包　體力恢復',1.3);
    }
  }
  drops=drops.filter(d=>!d.used);
  foes=foes.filter(f=>f.hp>0 || f.fade<1);
  motes=motes.filter(m=>m.life>0);
  for (const m of motes) {m.x+=m.vx*dt;m.y+=m.vy*dt;m.vy+=(m.g??190)*dt;m.life-=dt;}
  fx=fx.filter(e=>(e.age+=dt)<e.life);
  camera=moveTo(camera,clamp(player.x-182,0,WORLD-W),380*dt);
  if (!player.hp) { if (player.fade>.78) loseLife(); return; }
  if (arena && !foes.some(f=>f.hp>0 || f.fade<.70)) {
    bossWaves=[];groundClaws=[];rings=[];clawCooldown=0;
    if(arena.after&&arenaPhase===0){
      arenaPhase=1;
      const direction=player.x>(arena.left+arena.right)/2?-1:1;
      foes=arena.after.map(([kind,x,y],i)=>fighter(kind,clamp(player.x+direction*(105+i*61),arena.left+18,arena.right-18),y,i));
      captureCheckpoint();
      attackTurn=.55;
      updateHud();tone('alert');notice(arena.after[0][0]==='champion'?'天台拳館　赤膊拳王登場':'貨運集散場　背心紳士與雙戰輪女鬥士登場',2.1);
      return;
    }
    if (waveIndex===waves.length) {end(true);return;}
    drops.push({x:arena.medic,y:208});
    arena=null; checkpoint=null; tone('clear'); notice('街道已清空　繼續向右',2.3);
  }
  if (!arena && waves[waveIndex] && player.x>=waves[waveIndex].trigger) {
    arena=waves[waveIndex++];
    arenaPhase=0;
    foes=arena.foes.map(([kind,x,y,hp],i)=>fighter(kind,x,y,i,hp));
    captureCheckpoint();
    const boss=foes.find(f=>bosses[f.kind]);
    updateHud(); tone('alert'); notice(arena.label+'　'+(boss?bosses[boss.kind].name:'擊倒對手'),2.0);
  }
}

const rect=(x,y,w,h,color)=>{
  ctx.fillStyle=color; ctx.fillRect(Math.round(x),Math.round(y),w,h);
};
function poly(points,color) {
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
  for (const [x,y] of points.slice(1)) ctx.lineTo(x,y);
  ctx.closePath();ctx.fill();
}
function label(text,x,y,size,color) {
  ctx.fillStyle=color;ctx.font='bold '+size+'px "Microsoft JhengHei",sans-serif';
  ctx.textAlign='left';ctx.textBaseline='top';ctx.fillText(text,x,y);
}
let seed=9027;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const skyline=Array.from({length:133},(_,i)=>({x:i*27,h:16+rand()*52,w:17+rand()*16,lit:rand()>.44}));
const asphalt=Array.from({length:1390},()=>({x:rand()*WORLD,y:149+rand()*121,w:1+Math.floor(rand()*10),a:rand()}));
const rain=Array.from({length:125},()=>({x:rand()*W,y:rand()*H,s:38+rand()*115,n:3+rand()*7}));
const stores=[
  ['福安藥行','#65d1bd','glass'],['永和豆漿','#f5ba67','glass'],['三和電器','#e35862','shutter'],
  ['華興市場','#f5ba67','market'],['金葉茶行','#65d1bd','market'],['百吉冰室','#e35862','glass'],
  ['大豐修車廠','#e35862','garage'],['大豐零件','#65d1bd','garage'],['林記五金','#f5ba67','shutter']
];
function paintStore(i) {
  const x=i*155, [name,light,kind]=stores[i];
  const wall=['#253747','#34394b','#343344'][i%3];
  rect(x,37,155,107,wall); rect(x,37,155,4,'#101725'); rect(x,42,155,1,'#516077');
  for(let j=0;j<4;j++){
    const off=x+10+j*36;
    rect(off,47,26,29,'#172234');rect(off+2,49,22,23,j%3===i%3?'#735b61':'#273b4f');
    rect(off+11,49,2,23,'#152132');rect(off+2,59,22,2,'#152132');
    rect(off-2,74,30,3,'#131c2a');
  }
  rect(x+3,85,148,59,'#101b2a');
  if(kind==='shutter'||kind==='garage'){
    rect(x+13,91,127,48,'#435064');
    for(let y=93;y<140;y+=5){rect(x+14,y,125,1,'#5b6074');rect(x+14,y+1,125,1,'#303b4d');}
    rect(x+63,131,20,2,'#252c3a');
    if(kind==='garage'){
      for(let j=0;j<3;j++) rect(x+20+j*21,121,12,4,light);
      rect(x+104,122,22,16,'#322936');rect(x+106,123,18,2,'#a06b5d');
    }
  } else {
    rect(x+15,94,121,45,kind==='market'?'#694c48':'#344759');
    for (let j=0;j<4;j++){
      const off=x+19+j*29;
      rect(off,97,24,32,j%2===0?'#8a746d':'#495963');
      rect(off,103,24,2,'#c39774');rect(off,117,24,3,'#302d3c');
      for(let k=0;k<4;k++) rect(off+k*5,111+(k%2)*2,3,6,k%3===0?'#dfad70':'#78968e');
      rect(off+24,95,3,44,'#232c35');
    }
    rect(x+15,131,121,8,'#2d3341');
    if(kind==='market'){
      poly([[x+4,91],[x+147,91],[x+142,104],[x+1,104]],'#3c293b');
      for(let j=0;j<8;j++) rect(x+8+j*17,92,8,10,j%2?'#bd9778':'#8a535b');
    }
  }
  rect(x+4,76,147,3,'#181d2e');
  rect(x+20,79,113,15,'#151d2c');rect(x+20,79,113,1,light);
  rect(x+26,83,2,7,light);rect(x+124,83,2,7,light);
  label(name,x+39,81,10,light);
  rect(x+2,88,6,57,'#172030');rect(x+4,100,2,36,'#515367');
  rect(x+146,88,7,57,'#16212f');rect(x+148,101,2,40,'#484958');
  rect(x+7,141,138,3,'#655b65');
  rect(x+104,51,12,3,'#a38579');
  if(i%2===0){
    rect(x+136,53,3,31,'#131929');rect(x+139,56,11,27,light);rect(x+140,58,9,23,'#2b2a3c');
    label('營',x+140,60,8,light);label('業',x+140,70,8,light);
  }
}
function paintNewStreets() {
  if(camera+W<ALLEY) return;
  rect(ALLEY,34,OVERPASS-ALLEY,110,'#432e41');
  rect(OVERPASS,46,FREIGHT-OVERPASS,98,'#1b343e');
  for(let x=ALLEY;x<OVERPASS;x+=96){
    if(x+96<camera || x>camera+W) continue;
    rect(x+4,43,91,99,'#4e3846');
    for(let y=47;y<136;y+=7){
      rect(x+4,y,90,1,'#382b3b');
      for(let i=x+13+(y%2)*8;i<x+89;i+=17)rect(i,y,1,6,'#3f2f3f');
    }
    rect(x+8,93,60,49,'#231d2a');rect(x+10,95,56,44,'#544154');
    for(let y=99;y<138;y+=4)rect(x+10,y,56,1,'#766070');
    rect(x+75,38,4,104,'#252230');rect(x+75,64,16,4,'#252230');
    rect(x+80,68,10,7,'#f48b68');rect(x+81,75,8,2,'#df6659');
    for(let i=0;i<3;i++){
      rect(x+69+i*6,127-i*3,9,13+i*3,'#262a31');
      rect(x+69+i*6,127-i*3,9,2,'#986854');
    }
  }
  rect(1465,70,85,15,'#231b28');label('市場後巷',1475,72,10,'#ffc384');
  for(let x=OVERPASS;x<FREIGHT;x+=130){
    if(x+130<camera || x>camera+W) continue;
    rect(x+12,67,101,76,'#253942');
    for(let i=0;i<5;i++)rect(x+14+i*22,83,12,26,'#536770');
    rect(x+18,121,108,2,'#67808a');rect(x+18,138,108,2,'#425762');
    rect(x+5,47,21,98,'#52636a');rect(x+8,49,5,93,'#73858c');
    rect(x+23,49,4,95,'#353f4b');
    rect(x+29,62,73,4,'#324955');rect(x+56,66,24,3,'#b5e2ce');
    poly([[x+56,69],[x+80,69],[x+123,145],[x+24,145]],'#5dddcb19');
    rect(x+33,34,37,7,'#17242d');
  }
  rect(OVERPASS,20,FREIGHT-OVERPASS,13,'#536474');
  rect(OVERPASS,33,FREIGHT-OVERPASS,15,'#273a46');
  rect(OVERPASS,47,FREIGHT-OVERPASS,4,'#15252c');
  rect(2015,69,89,16,'#172631');label('高架橋下',2025,71,10,'#a6ecd9');
}
function paintLateStreets() {
  for(const scene of lateScenes){
    const {start,end,wall,light,kind}=scene;
    if(camera+W<start || camera>end) continue;
    rect(start,32,end-start,112,wall);
    rect(start,33,end-start,5,'#171c2a');
    for(let x=start+8;x+105<end;x+=110){
      if(x+110<camera || x>camera+W) continue;
      if(kind==='freight'){
        rect(x,66,105,77,'#2c2633');rect(x+3,69,99,70,'#764f4b');
        for(let j=8;j<99;j+=8)rect(x+j,71,3,65,'#563b40');
        rect(x+77,73,3,62,'#a58a7e');
        rect(x+12,76,26,9,'#ba9b79');rect(x+12,125,63,2,'#9d6460');
      }else if(kind==='tunnel'){
        rect(x,45,106,12,'#32354c');rect(x+5,57,10,85,'#41465c');
        rect(x+20,73,83,63,'#161d2c');rect(x+20,132,83,2,'#5d526b');
        rect(x+28,60,34,3,light);rect(x+48,110,30,10,'#3f4454');
      }else if(kind==='dojo'){
        rect(x,65,105,75,'#282636');rect(x+5,72,95,54,'#8a675d');
        for(let j=8;j<96;j+=13)rect(x+j,73,3,55,'#493644');
        rect(x+8,130,89,4,'#b17f57');rect(x+49,84,7,15,light);
        poly([[x+48,99],[x+57,99],[x+84,140],[x+21,140]],'#f5d59225');
      }else{
        rect(x,76,104,65,'#301f2c');rect(x+7,96,90,30,'#7a513a');
        for(let j=0;j<7;j++)rect(x+2+j*15,74,12,12,j%2?'#e6ab68':'#a8424c');
        rect(x+2,126,100,6,'#ba774c');
        rect(x+11,57,10,11,'#ed674c');rect(x+83,57,10,11,'#ed674c');
        rect(x+14,56,4,13,light);rect(x+86,56,4,13,light);
      }
    }
    rect(start+33,44,91,17,'#201d2c');
    label(scene.label,start+43,47,10,light);
  }
}
function paintImportedStage(){
  if(!art.stageStrip?.naturalWidth)return false;
  const sceneX=clamp(Math.floor(camera),0,WORLD-W);
  const sections=[
    [0,STATION,art.stageStrip,0],[STATION,HALL,art.stationEntry,.75],
    [HALL,HOTEL,art.stationHall,.62],[HOTEL,DOJO,art.hotel,.57],
    [DOJO,WORLD,art.stageStrip,STATION-DOJO]
  ];
  ctx.imageSmoothingEnabled=false;
  for(const [left,right,image,cut] of sections){
    const from=Math.max(left,sceneX), to=Math.min(right,sceneX+W), width=to-from;
    if(width<=0)continue;
    const dest=from-sceneX;
    if(!image?.naturalWidth){rect(dest,0,width,150,'#252039');rect(dest,150,width,H-150,'#363849');continue;}
    if(image===art.stageStrip){
      ctx.drawImage(image,from+cut,0,width,H,dest,0,width,H);
    }else{
      const scale=image.naturalWidth/(right-left), seam=Math.round(image.naturalHeight*cut);
      ctx.drawImage(image,(from-left)*scale,0,width*scale,seam,dest,0,width,150);
      ctx.drawImage(image,(from-left)*scale,seam,width*scale,image.naturalHeight-seam,dest,150,width,H-150);
    }
  }
  return true;
}
function scenery() {
  const parallax=camera*.33;
  rect(0,0,W,H,'#141e33');rect(0,16,W,57,'#202b45');
  rect(365-parallax*.25,9,25,3,'#66768c');rect(362-parallax*.25,12,31,15,'#66768c');
  rect(368-parallax*.25,27,20,3,'#66768c');rect(374-parallax*.25,7,13,25,'#66768c');
  for (let i=0;i<skyline.length;i++){
    const b=skyline[i], x=b.x-parallax, y=77-b.h;
    if(x<-40||x>W)continue;
    rect(x,y,b.w,b.h,'#151f32'); rect(x+3,y-3,b.w-7,3,'#172239');
    if(b.lit) for(let row=0;row<3;row++) rect(x+7+(row%2)*5,y+7+row*8,3,2,'#786c77');
  }
  ctx.save();ctx.translate(-Math.floor(camera),0);
  for(let i=0;i<stores.length;i++) if(i*155+155>=camera && i*155<=camera+W) paintStore(i);
  paintNewStreets();
  paintLateStreets();
  if(camera+W>2492&&camera<2750){
    rect(2495,130,253,7,'#202634');
    rect(2498,61,174,67,'#56333c');rect(2501,64,169,3,'#946353');
    for(let x=2507;x<2670;x+=11)rect(x,68,2,58,'#795048');
    rect(2681,81,53,43,'#345b6f');rect(2689,85,37,19,'#142a40');
    rect(2724,108,20,17,'#345b6f');rect(2738,112,6,5,'#ffcf8a');
    for(const x of [2524,2550,2713]){
      rect(x-9,125,19,17,'#151b28');rect(x-4,129,9,9,'#526273');
    }
  }
  rect(0,144,WORLD,5,'#80727b');rect(0,149,WORLD,3,'#362f43');
  rect(0,152,WORLD,118,'#2a364a');rect(0,184,WORLD,86,'#303b51');
  rect(0,224,WORLD,46,'#293449');rect(0,255,WORLD,15,'#222e43');
  rect(ALLEY,152,OVERPASS-ALLEY,118,'#63375024');
  rect(OVERPASS,152,FREIGHT-OVERPASS,118,'#14747126');
  for(const scene of lateScenes) rect(scene.start,152,scene.end-scene.start,118,scene.wall+'3a');
  for(const [start,end,spacing,color] of [[ALLEY,OVERPASS,96,'#f48b68'],[OVERPASS,FREIGHT,130,'#b5e2ce'],
    ...lateScenes.map(scene=>[scene.start,scene.end,110,scene.light])]){
    for(let x=start+82;x<end;x+=spacing){
      if(x<camera-60||x>camera+W+60) continue;
      poly([[x-17,152],[x+12,152],[x+44,248],[x-36,248]],color+'13');
      rect(x-21,168,32,1,color+'53');rect(x-9,199,36,2,color+'31');
      rect(x-24,219,43,1,color+'29');rect(x-5,234,22,1,color+'3e');
    }
  }
  for(let i=0;i<stores.length;i++){
    const x=i*155+77, light=stores[i][1];
    if(x<camera-80||x>camera+W+80) continue;
    poly([[x-22,151],[x+20,151],[x+63,245],[x-51,245]],light+'13');
    rect(x-33,199,59,2,light+'29');rect(x-26,205,43,1,light+'33');rect(x+7,216,48,2,light+'1c');
    rect(x-17,163,38,2,light+'44');rect(x-25,168,21,2,light+'32');
  }
  for(const a of asphalt){
    if(a.x<camera-12||a.x>camera+W) continue;
    rect(a.x,a.y,a.w,1,a.a>.8?'#647182':a.a>.4?'#3e4a60':'#253143');
  }
  for(let x=18;x<WORLD;x+=68){rect(x,251,37,2,'#786b63');rect(x+3,253,33,1,'#594e53');}
  for(const x of [73,535,980,1195]){
    rect(x,136,20,4,'#151f2e');rect(x+3,118,15,17,'#243b42');rect(x+2,117,17,3,'#62736b');
    rect(x+6,122,2,11,'#3e5355');rect(x+13,121,3,12,'#162b35');
    rect(x+21,140,13,2,'#252936');
  }
  for(const x of [35,430,871,1295]){
    rect(x,80,3,66,'#192534');rect(x+1,96,1,46,'#5e646d');
    rect(x,78,21,4,'#242f3c');rect(x+14,82,10,2,'#f5ba67');
    poly([[x+14,84],[x+24,84],[x+47,150],[x-12,150]],'#f5ba6711');
  }
  ctx.restore();
}

function stroke(x1,y1,x2,y2,width,color){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='square';
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}
function limb(x1,y1,x2,y2,w,base,trim) {
  stroke(x1,y1,x2,y2,w+2,'#141927');
  stroke(x1,y1,x2,y2,w,base);
  stroke(x1,y1-1,x2,y2-1,Math.max(1,w*.28),trim);
}
function paintFighter(f){
  if((f.kind==='mamba'||f.kind==='cane')&&paintStationBoss(f))return;
  if((f.kind==='tony'||f.kind.startsWith('tonyGuard')) && paintTonyGroup(f))return;
  if(f.kind==='ring' && bossFrames.ringHero){
    const a=f.attack;
    if(a?.type==='ringCast'&&!a.landed)redCyclone(f.x-camera+f.face*13,f.y-44,a.elapsed,12,.72);
    if(f.ringCatch)redCyclone(f.x-camera+f.face*16,f.y-45,time,12,f.ringCatch/.14);
    const force=a?.type==='ringCast'||a?.type==='ringSlash'?1:.40;
    ctx.save();ctx.shadowColor='#ff342b';ctx.shadowBlur=7;
    for(let i=0;i<3;i++)redCyclone(f.x-camera+Math.sin(time*7+i)*5,f.y-17-i*17,time+i*.09,19+i*4,force*.72);
    ctx.restore();
    paintLeatherHero(f);return;
  }
  if(bosses[f.kind] && f.kind!=='boss'){
    paintSpecialBoss(f);
    return;
  }
  if(f.kind==='player' && bossFrames.heroLeather){
    paintLeatherHero(f);
    return;
  }
  if(f.kind==='player' && f.attack?.type==='uppercut' && bossFrames.hero){
    const x=f.x-camera, y=f.y;
    const [pose,lift]=uppercutFrame(f.attack.elapsed);
    rect(x-15,y-2,30,4,'#10172880');
    ctx.save();ctx.translate(x,y-lift);ctx.imageSmoothingEnabled=false;
    drawMotionFrame(bossFrames.hero,pose,62,f.face);
    ctx.restore();
    return;
  }
  if(drawAtlasFighter(f)) return;
  const x=Math.round(f.x-camera), y=Math.round(f.y);
  if(x<-60||x>W+60) return;
  const boss=f.kind==='boss', fast=f.kind==='rush', s=boss?1.30:fast?.89:1;
  const [dark,base,mid,light,skin,shine,hair,boot]=palettes[f.kind];
  const a=f.attack, spec=a&&attacks[a.type];
  const spinning=a?.type==='spin' && a.landed && a.elapsed<.42;
  const strike=a && a.elapsed>=spec.wind && (spinning || a.elapsed<spec.wind+.115);
  const telegraph=a && f.kind!=='player' && a.elapsed<spec.wind;
  const walking=f.walk?Math.sin(f.step):0;
  const flat=f.down>0||f.hp===0;
  const crouch=f.dodge>0?-8:f.stun>0?-3:0;
  ctx.save();
  if(f.hp===0) ctx.globalAlpha=clamp((1-f.fade)/.36,0,1);
  if(f.entry>0) ctx.globalAlpha=.64;
  if(f.inv>.22 && f.kind==='player' && !f.dodge && Math.floor(time*22)%2===0) ctx.globalAlpha=.58;
  rect(x-13*s,y-2,26*s,4,'#10172880');rect(x-10*s,y+2,20*s,2,'#1017285c');
  ctx.translate(x,y-2);ctx.scale(f.face*s,s);
  if(flat){ctx.translate(4,-4);ctx.rotate(-Math.PI*.47);ctx.translate(0,8);}
  if(f.dodge>0) ctx.transform(1,0,-.48,.76,0,0);
  const bob=Math.round(Math.abs(walking)*2)+crouch;
  const hip=-17-bob, shoulder=-33-bob;
  const kick=strike&&(a.type==='kick'||a.type==='rush'||spinning);
  const punch=strike&&!kick;
  const rearFoot=Math.round(-5-walking*8), leadFoot=Math.round(7+walking*8);
  limb(-5,hip,rearFoot,-4,6,dark,base);
  rect(rearFoot-4,-5,9,4,dark);rect(rearFoot-2,-5,7,2,boot);
  if(kick){
    limb(4,hip,15,-20,6,dark,base);limb(15,-20,29,-22,6,base,mid);
    rect(29,-25,7,6,dark);rect(30,-25,6,2,boot);
  }else{
    limb(3,hip,leadFoot,-4,7,dark,mid);
    rect(leadFoot-3,-5,11,4,dark);rect(leadFoot-1,-5,8,2,boot);
  }
  limb(-7,shoulder,-10-walking*4,shoulder+8,6,base,mid);
  const bodyColor=f.flash>.08?'#fff0d4':mid;
  poly([[-8,shoulder-3],[4,shoulder-4],[10,shoulder],[8,hip+2],[-8,hip+2],[-12,shoulder+3]],dark);
  poly([[-8,shoulder-2],[4,shoulder-3],[8,shoulder+1],[6,hip],[-7,hip],[-10,shoulder+3]],bodyColor);
  rect(-8,shoulder+4,4,hip-shoulder-4,base);
  rect(2,shoulder,2,hip-shoulder,light);rect(-8,hip-1,15,3,dark);
  rect(0,hip-1,4,2,boot);
  rect(-4,shoulder-7,8,5,skin);
  rect(-7,shoulder-16,14,12,dark);
  rect(-6,shoulder-15,12,9,skin);rect(1,shoulder-13,6,6,shine);
  rect(4,shoulder-10,5,3,shine);rect(3,shoulder-12,3,1,dark);
  if(boss){
    rect(-8,shoulder-18,15,5,hair);rect(-9,shoulder-17,2,10,hair);rect(-10,shoulder-14,19,2,light);
  }else{
    rect(-8,shoulder-17,13,4,hair);rect(-8,shoulder-14,4,6,hair);
    rect(-5,shoulder-17,8,1,f.kind==='player'?'#605264':light);
    if(f.kind==='player') {rect(-9,shoulder-8,4,2,light);rect(-1,shoulder+4,5,2,light);}
  }
  if(punch){
    const far=a.type==='hook'?29:a.type==='slam'?34:24;
    limb(6,shoulder+2,far-8,shoulder+(boss?8:2),7,base,mid);
    limb(far-8,shoulder+(boss?8:2),far,shoulder+(boss?15:0),6,skin,shine);
    rect(far-1,shoulder+(boss?12:-3),6,5,shine);
    rect(far+7,shoulder+(boss?16:1),7,1,light+'b0');
  } else {
    const hand=telegraph?(boss?-7:3):12+walking*3, lift=telegraph?-8:4;
    limb(6,shoulder+2,9,shoulder+11,7,base,mid);
    limb(9,shoulder+11,hand,shoulder+lift,5,skin,shine);
    rect(hand-2,shoulder+lift-3,6,5,shine);
  }
  ctx.restore();
  if(telegraph){
    const top=y-57*s;
    rect(x-1,top,3,6,boss?'#e35862':'#f5ba67');rect(x-1,top+8,3,2,boss?'#e35862':'#f5ba67');
  }
  if(f.kind!=='player'&&!boss&&f.hp>0&&f.hp<f.max&&!flat){
    rect(x-9,y-49*s,18,3,'#171b2c');rect(x-8,y-49*s,16*f.hp/f.max,2,light);
  }
}

// The sprite atlas is decoded once. Each cell uses the character's feet as its anchor.
const art = { street: null, cast: null };
const bossFrames = {};
function loadArt() {
  loadActionSheets();
  if (typeof Image === 'undefined') return;
  const strip=new Image();
  strip.onload=()=>{
    if(strip.naturalWidth===ORIGINAL_WORLD&&strip.naturalHeight===H)art.stageStrip=strip;
  };
  strip.src=byId('stageStripAsset').textContent.trim();
  for(const key of ['stationEntry','stationHall','hotel']){
    const layer=new Image();
    layer.onload=()=>{art[key]=layer;};
    layer.src=byId(key+'Asset').textContent.trim();
  }
  const scene = new Image();
  scene.onload = () => { art.street = scene; };
  scene.src = byId('streetAsset').textContent.trim();
  const sheet = new Image();
  sheet.onload = () => { art.cast = unpackCast(sheet); };
  sheet.src = byId('castAsset').textContent.trim();
  for(const kind of Object.keys(bosses).filter(kind=>kind!=='boss')){
    const source=document.getElementById(kind+'Asset');
    if(!source) continue;
    const sprite=new Image();
    sprite.onload=()=>{art[kind]=sprite;};
    sprite.src=source.textContent.trim();
  }
  const manifest=byId('bossFrameLayout');
  if(manifest){
    for(const [kind,frames] of Object.entries(JSON.parse(manifest.textContent))){
      const image=new Image();
      image.onload=()=>{bossFrames[kind]={image,frames,profile:fighterArtScale[kind]};};
      image.src=byId(kind+'Frames').textContent.trim();
    }
  }
}
const bossAttackPose={sweep:7,batSmash:7,elbow:7,flyKick:3,clawRush:7,belly:7,critical:2,bayonet:3,burst:2,palm:2,dragonKick:3,freightDash:2,vestThrow:1};
function uppercutFrame(elapsed) {
  const times=[0,.055,.115,attacks.uppercut.wind,.25,.35,.49,.61];
  const heights=[0,0,0,16,29,24,0,0];
  let pose=0;
  while(pose<7&&elapsed>=times[pose+1])pose++;
  const lift=pose===7?0:heights[pose]+(heights[pose+1]-heights[pose])*(elapsed-times[pose])/(times[pose+1]-times[pose]);
  return [pose,Math.max(0,Math.round(lift))];
}
// Four distinct contacts/passing poses per leg, sampled by distance rather than redraw time.
const gaitWalk=[
  [1,0,0,-1], [.71,1,0,0], [.19,0,3,1],[-.56,0,2,1],
  [-1,0,0,-1],[-.71,0,1,0],[-.19,3,0,1],[.56,2,0,1]
];
const gaitRun=[
  [1,0,2,0],[.62,0,5,2],[.08,3,6,4],[-.65,5,2,2],
  [-1,2,0,0],[-.62,5,0,2],[-.08,6,3,4],[.65,2,5,2]
];
function attackBeat(attack){
  const spec=attacks[attack.type], t=attack.elapsed;
  return t<spec.wind*.46?0:t<spec.wind?1:t<spec.wind+.09?2:t<spec.wind+.2?3:4;
}
function poseAttackBeat(f){
  if(!f.attack)return;
  const beat=attackBeat(f.attack);
  ctx.translate([-1,-2,2,1,0][beat]*f.face,[0,1,-1,0,0][beat]);
  ctx.rotate([-.035,-.08,.064,.028,0][beat]*f.face);
}
function gaitPhase(f){
  return Math.floor(f.gaitDistance/(f.run?7.9:5.4))%8;
}
function gaitActive(f){
  return f.walk&&f.hp&&!f.attack&&!f.guardTime&&!f.guardFlash&&!f.stun&&!f.down&&!f.airTime&&!f.dodge;
}
const gaitCache=new WeakMap();
function drawGaitSprite(image,sx,sy,sw,sh,anchor,ground,width,height,f){
  let frames=gaitCache.get(image);
  if(!frames){frames=new Map();gaitCache.set(image,frames);}
  const key=[sx,sy,sw,sh,anchor,ground,Math.round(width),Math.round(height),Number(f.run),gaitPhase(f)].join(':');
  let frame=frames.get(key);
  if(!frame){
    const margin=Math.ceil(height*.32)+8;
    const x=Math.ceil(anchor*width/sw)+margin;
    const y=Math.ceil(ground*height/sh)+margin;
    const canvas=artCanvas(Math.ceil(width)+2*margin,Math.ceil(height)+2*margin);
    const g=canvas.getContext('2d');
    g.translate(x,y);
    g.imageSmoothingEnabled=false;
    buildGaitFrame(g,image,sx,sy,sw,sh,anchor,ground,width,height,f);
    frame={canvas,x,y};
    frames.set(key,frame);
  }
  ctx.drawImage(frame.canvas,-frame.x,-frame.y);
}
function buildGaitFrame(g,image,sx,sy,sw,sh,anchor,ground,width,height,f){
  const [swing,leftLift,rightLift,bob]=(f.run?gaitRun:gaitWalk)[gaitPhase(f)];
  const left=-anchor*width/sw, top=-ground*height/sh;
  const hip=Math.round(sh*.58), split=Math.round(clamp(anchor,sw*.30,sw*.70));
  const amplitude=f.run?height*.15:height*.085;
  const lean=f.run?height*.095:height*.027;
  // The upper body and both legs are sampled from the same character's art.
  // Moving horizontal strips keeps the outfit and limbs attached through each pose.
  const rows=Math.ceil(height);
  for(let row=0;row<rows;row++){
    const y0=Math.floor(row*sh/rows), y1=Math.max(y0+1,Math.floor((row+1)*sh/rows));
    const progress=Math.max(0,(y0-hip)/Math.max(1,sh-hip));
    if(y0<=hip){
      const bend=(1-row/rows)*lean+swing*(1-row/rows)*height*.025;
      g.drawImage(image,sx,sy+y0,sw,y1-y0,Math.round(left+bend),Math.round(top+row-bob),Math.ceil(width),1);
    }else{
      const splitX=split*width/sw;
      const lShift=Math.round(swing*amplitude*progress), rShift=-lShift;
      const lY=Math.round(top+row-bob-leftLift*progress), rY=Math.round(top+row-bob-rightLift*progress);
      g.drawImage(image,sx,sy+y0,split,y1-y0,Math.round(left+lShift),lY,Math.ceil(splitX),2);
      g.drawImage(image,sx+split,sy+y0,sw-split,y1-y0,Math.round(left+splitX+rShift),rY,Math.ceil(width-splitX),2);
    }
  }
}
// Calibrate from the anatomy in the source sheet, in source pixels.
// A tuck, a raised fist, or a horizontal kick must keep the same scale.
const fighterArtScale={
  heroLeather:{standing:83},
  tingGait:{standing:404},
  heroGuard:{standing:396},
  heroJump:{standing:307},
  guardNew:{standing:349},
  moveNew:{standing:302},
  hurtNew:{standing:297},
  tossNew:{standing:291},
  ato:{standing:247},
  atoIdle:{standing:1274},
  atoWalk:{standing:409},
  atoMotion:{standing:254,fitted:{9:260}},
  tonyClean:{standing:335,fitted:{5:331,6:329,9:332,10:337}}
};
function motionScale(atlas,pose,height){
  const profile=atlas.profile;
  return height/(profile?.fitted?.[pose]??profile?.standing??atlas.frames[0][3]);
}
function drawAtlasGait(atlas,pose,height,face,widthFactor,f){
  const [sx,sy,sw,sh,anchor,ground,dir]=atlas.frames[pose];
  const scale=motionScale(atlas,pose,height);
  ctx.scale(face*dir,1);
  drawGaitSprite(atlas.image,sx,sy,sw,sh,anchor,ground,sw*scale*widthFactor,sh*scale,f);
}
function drawMotionFrame(atlas,pose,height,face,widthFactor=1) {
  const [sx,sy,sw,sh,anchor,ground,dir]=atlas.frames[pose];
  const scale=motionScale(atlas,pose,height);
  ctx.scale(face*dir,1);
  ctx.drawImage(atlas.image,sx,sy,sw,sh,Math.round(-anchor*scale*widthFactor),Math.round(-ground*scale),
    Math.round(sw*scale*widthFactor),Math.round(sh*scale));
}
function bossPose(f) {
  const role=motionRoles[f.kind];
  if(!f.hp||f.down) return role.down;
  if(f.guardTime||f.guardFlash)return role.guard;
  if(f.airTime)return role.jump;
  if(f.dodge)return role.run;
  const a=f.attack, spec=attacks[a?.type];
  if(f.kind==='mask' && bossFrames.maskNew){
    if(a?.type==='clawRush') return a.elapsed>=spec.wind-.10?3:2;
    return f.stun?4:f.walk?1:0;
  }
  if(f.kind==='gentleman' && bossFrames.gentlemanNew){
    if(a?.type==='dragonKick') return a.elapsed>=spec.wind?2:0;
    if(a?.type==='freightDash') return a.elapsed>=spec.wind-.22?3:0;
    if(a?.type==='vestThrow') return 4;
    return f.walk?1:0;
  }
  if(f.kind==='gentleman'){
    if(a?.type==='dragonKick')return a.landed?(a.elapsed<spec.wind+.14?3:4):2;
    if(a?.type==='freightDash')return a.elapsed<spec.wind-.19?6:a.elapsed<spec.wind+.13?1:6;
    if(a?.type==='vestThrow')return a.grabbed?1:0;
    return f.walk?1:0;
  }
  if(f.kind==='chain' && a?.type==='sweep' && a.elapsed>=spec.wind-.20) return 7;
  if(a?.type==='royalFlurry' && a.landed) return a.pulses%2===1?7:3;
  if(a?.landed && a.elapsed<spec.wind+.38) return bossAttackPose[a.type]??2;
  if(a && !a.landed && spec.dash && a.elapsed>=spec.wind-.19) return 6;
  if(f.stun>0) return 4;
  if(a && !a.landed && a.type==='palm') return 3;
  if(a && !a.landed && (a.type==='burst'||a.type==='bayonet')) return 7;
  if(f.walk) return Math.floor(f.step*.65)%2===0 ? 1 : (bosses[f.kind].speed>=57?6:0);
  return 0;
}
function paintChainSweep(frame,scale,attack,spec){
  // Anchor uses the same transform as the sprite, including its mirrored facing.
  const gripX=(139-frame[4])*scale;
  const gripY=(43-frame[5])*scale;
  const phase=attack.elapsed-spec.wind;
  const swing=phase<0?clamp((phase+.15)/.15,0,1):clamp(1-Math.max(0,phase-.045)/.29,0,1);
  const endX=gripX+(spec.reach-gripX)*swing+4*(1-swing);
  const endY=gripY+19*(1-swing)+6*swing;
  let lastX=gripX,lastY=gripY;
  const links=Math.max(5,Math.round(Math.hypot(endX-gripX,endY-gripY)/4));
  for(let index=1;index<=links;index++){
    const t=index/links;
    const x=gripX+(endX-gripX)*t;
    const y=gripY+(endY-gripY)*t-Math.sin(t*Math.PI)*10*swing;
    stroke(lastX,lastY,x,y,3,'#343741');
    stroke(lastX,lastY-1,x,y-1,index%2?1:2,index%2?'#a3b6c0':'#f0ece1');
    lastX=x;lastY=y;
  }
}
function redCyclone(x,y,clock,radius,alpha){
  ctx.save();
  ctx.translate(x,y);
  const colors=['#ff291d','#fe551e','#ffba8e'];
  for(let i=0;i<3;i++){
    const spin=clock*24+i*Math.PI*.65;
    ctx.beginPath();
    ctx.globalAlpha=clamp(alpha,0,1)*(.86-i*.15);
    ctx.strokeStyle=colors[i];
    ctx.lineWidth=i===0?3:1;
    ctx.ellipse(0,0,radius+i*3,(radius+i)*.40,-.18,spin,spin+Math.PI*1.22);
    ctx.stroke();
  }
  ctx.restore();
}
const bossSpirits={
  freightDash:{asset:'boarSpirit',color:'#ffd075',height:112,offset:-11,lead:.25,tail:.24},
  clawRush:{asset:'scorpionSpirit',color:'#e3f0ff',height:98,offset:-13,lead:.22,tail:.19},
  palm:{asset:'dragonSpirit',color:'#b373ff',height:111,offset:4,lead:.52,tail:.31}
};
function drawSpirit(asset,x,y,height,face,alpha){
  const atlas=bossFrames[asset];
  if(!atlas||alpha<=0)return;
  const [sx,sy,sw,sh]=atlas.frames[0], width=height*sw/sh;
  ctx.save();
  ctx.globalAlpha=clamp(alpha,0,1);
  ctx.translate(x,y);
  ctx.scale(face,1);
  ctx.imageSmoothingEnabled=false;
  const glow=asset==='fireDragon'?'#ff7d24':asset==='thunderEagle'?'#8edcff':asset==='boarSpirit'?'#ff9e28':asset==='scorpionSpirit'?'#d4fbff':'#a750ff';
  ctx.shadowColor=glow;ctx.shadowBlur=5+2*Math.sin(time*17);
  ctx.drawImage(atlas.image,sx,sy,sw,sh,-width*.57,-height,width,height);
  if(asset==='boarSpirit'){
    ctx.globalAlpha*=.36;ctx.shadowColor='#ffd460';ctx.shadowBlur=10;
    ctx.drawImage(atlas.image,sx,sy,sw,sh,-width*.57,-height,width,height);
  }
  ctx.shadowBlur=0;
  const light=asset==='boarSpirit'?'#fff4bf':asset==='scorpionSpirit'?'#ecffff':'#edcaff';
  const glints=asset==='scorpionSpirit'?[[.04,-.92],[.22,-.40],[.36,-.32]]:[[.34,-.54]];
  ctx.strokeStyle=light;ctx.lineWidth=1.2;
  for(const [gx,gy] of glints){
    const r=2.5+2*Math.sin(time*22+gx*8);
    ctx.beginPath();ctx.moveTo(width*gx-r,height*gy);ctx.lineTo(width*gx+r,height*gy);
    ctx.moveTo(width*gx,height*gy-r);ctx.lineTo(width*gx,height*gy+r);ctx.stroke();
  }
  ctx.restore();
}
function paintBossSpirit(f,x,y){
  const a=f.attack, config=bossSpirits[a?.type];
  if(!config||!f.hp)return;
  const relative=a.elapsed-attacks[a.type].wind;
  if(relative<=-config.lead||relative>=config.tail)return;
  const expanding=relative<0;
  const progress=expanding?clamp(1+relative/config.lead,0,1):clamp(relative/config.tail,0,1);
  const fade=expanding?easeOut(progress):(1-progress)**1.7;
  const size=expanding?(.34+.66*easeOut(progress)+Math.sin(progress*Math.PI)*.12):1+progress*.30;
  const phase=clamp((relative+(a.type==='palm'?0:.19))/(config.tail+.19),0,1);
  const launch=easeOut(phase)*(a.type==='palm'?48:32);
  const height=config.height*1.13*size;
  const origin=x+(config.offset+launch)*f.face;
  const bob=Math.sin(a.elapsed*24)*2;
  if(phase>0){
    for(let i=3;i>=1;i--)drawSpirit(config.asset,origin-i*15*f.face,y-2+bob,height*(1-i*.09),f.face,fade*(.28-i*.05));
    ctx.save();ctx.globalAlpha=fade*.55;
    for(let i=0;i<5;i++)stroke(origin-f.face*(31+i*8),y-18-i*11,origin-f.face*(12+i*4),y-20-i*11,1,config.color);
    ctx.restore();
  }
  drawSpirit(config.asset,origin,y+3+bob,height,f.face,.92*Math.sqrt(fade));
  ctx.save();
  ctx.globalAlpha=fade*.85;
  for(let i=0;i<3;i++){
    const spread=12+i*11, dx=Math.sin(a.elapsed*34+i*2)*spread;
    const px=origin+dx;
    const py=y-30-i*19;
    stroke(px-7*f.face,py+6,px,py-1,1,config.color);
    stroke(px,py-1,px+6*f.face,py+1,1,config.color);
  }
  ctx.restore();
}
function paintDragonWave(wave,x,y,d){
  for(let i=3;i>=1;i--){
    drawSpirit('dragonSpirit',x-(i*17+4)*d,y+22,73-i*9,d,.38-i*.075);
    ctx.save();ctx.globalAlpha=.32-i*.045;ctx.fillStyle='#1b1026';ctx.beginPath();
    ctx.ellipse(x-i*14*d,y+3,14,6+i,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  drawSpirit('dragonSpirit',x-3*d,y+27,78,d,.94);
  const rand=boltRng(Math.floor(wave.age*36)+61);
  strokeBolt(boltPoints(x-23*d,y+8,x+27*d,y-12,rand,5,5),'#d397ff',.88);
  ctx.save();
  ctx.lineCap='round';
  stroke(x-34*d,y+5,x+16*d,y,8,'#31134f');
  stroke(x-29*d,y+3,x+17*d,y,4,'#a255fd');
  stroke(x-17*d,y+1,x+16*d,y,1,'#f0d6ff');
  ctx.restore();
}
function vestMotionPose(f){
  const a=f.attack;
  if(a?.type==='freightDash'){
    const t=a.elapsed-attacks.freightDash.wind;
    if(t<-.25||t>.24)return null;
    return t<-.16?4:t<-.085?5:t<.045?6:7;
  }
  if(!gaitActive(f))return null;
  return (f.run?4:0)+Math.floor(gaitPhase(f)/2);
}
function stationBossPose(f){
  if(!f.hp||f.down||f.stun)return 15;
  const a=f.attack;
  if(a){
    const spec=attacks[a.type], secondary=a.type==='venomKick'||a.type==='widowSweep';
    if(!a.landed)return secondary?12:9;
    if(a.elapsed>spec.end-.16)return secondary?14:11;
    if(a.type==='mambaFlurry')return a.pulses%2===0?10:11;
    return secondary?13:10;
  }
  return gaitActive(f)?(f.run?4:0)+Math.floor(f.gaitDistance/(f.run?8:7))%4:8;
}
function paintStationSnake(x,y,length,bend,age,color,core,width){
  let headY=y;
  ctx.lineCap='round';
  for(const [thickness,pigment] of [[width+4,color],[width,core]]){
    ctx.strokeStyle=pigment;ctx.lineWidth=thickness;ctx.beginPath();
    for(let i=0;i<=15;i++){
      const t=i/15, px=x+length*t;
      const py=y+bend*t+Math.sin(t*9-age*25)*Math.sin(t*Math.PI)*8;
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      headY=py;
    }
    ctx.stroke();
  }
  const tip=x+length, jaw=width*1.9+2;
  poly([[tip-jaw,headY-2],[tip-2,headY-jaw*.66],[tip+jaw,headY-2],[tip+jaw*.42,headY+1],[tip+jaw*.82,headY+jaw*.55],[tip-3,headY+jaw*.42]],color);
  rect(tip-2,headY-3,3,2,core);
}
function paintStationSpider(age,power){
  ctx.save();
  ctx.translate(-9,-10);ctx.scale(.47+.65*power,.47+.65*power);
  for(let i=0;i<8;i++){
    const t=i/8, x=Math.cos(i*2.39+age*3)*(25+17*t), y=-13-i*5;
    const radius=19+10*t;
    const haze=ctx.createRadialGradient(x,y,0,x,y,radius);
    haze.addColorStop(0,'#1f1724a8');haze.addColorStop(1,'#17132000');
    ctx.fillStyle=haze;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  ctx.translate(0,-39);
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const tip=side*(42+i*8), top=-34+9*i;
    ctx.beginPath();ctx.moveTo(side*7,-2);ctx.lineTo(side*(23+i*7),top);
    ctx.lineTo(tip,top+11);ctx.lineTo(tip+side*(7-i),25+i*5);
    ctx.strokeStyle='#604d51';ctx.lineWidth=6;ctx.stroke();
    ctx.strokeStyle='#110e17';ctx.lineWidth=4;ctx.stroke();
  }
  const gloss=ctx.createRadialGradient(-8,-29,0,0,-19,32);
  gloss.addColorStop(0,'#4c3e4d');gloss.addColorStop(.6,'#191621');gloss.addColorStop(1,'#090911');
  ctx.fillStyle=gloss;
  ctx.beginPath();ctx.ellipse(0,-18,24,29,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.ellipse(4,11,15,12,0,0,Math.PI*2);ctx.fill();
  poly([[-9,-28],[9,-28],[2,-19],[8,-10],[-8,-10],[-2,-19]],'#e03545');
  for(const x of [-2,4,10])rect(x,10,2,2,'#ff7a60');
  ctx.restore();
}
function paintStationSpirit(f,x,y,atlas,pose){
  const a=f.attack;
  if(!a||!f.hp||f.down||f.stun||a.type==='caneThrust')return;
  const spec=attacks[a.type], t=a.elapsed, power=easeOut(t/spec.wind);
  const fade=clamp((spec.end-t)/.23,0,1);
  ctx.save();ctx.translate(x,y);ctx.scale(f.face,1);
  if(a.type==='widowSweep'){
    ctx.globalAlpha=power*fade*.88;paintStationSpider(t,power);
  }else{
    ctx.globalCompositeOperation='lighter';
    if(a.type==='mambaFlurry'){
      ctx.globalAlpha=power*fade*.74;
      for(let i=0;i<(a.landed?10:3);i++){
        paintStationSnake(16,-44+i%3*4,16+power*(29+i*4),(i-4.5)*5,t+i*.034,'#ba721e','#ffd476',1+i%3);
      }
    }else{
      const [sx,sy,sw,sh,anchor,ground]=atlas.frames[pose], scale=motionScale(atlas,pose,bosses[f.kind].height);
      const toeX=(sw-anchor-3)*scale, toeY=(sh*.37-ground)*scale;
      ctx.globalAlpha=power*fade*.86;
      paintStationSnake(a.landed?toeX-9:8,a.landed?toeY:-25,a.landed?38+10*power:19,-8,t,'#50aa2b','#def481',a.landed?5:2);
    }
  }
  ctx.restore();
}
function paintStationBoss(f){
  const atlas=bossFrames[f.kind];
  if(!atlas)return false;
  const x=f.x-camera,y=f.y,pose=stationBossPose(f),height=bosses[f.kind].height;
  rect(x-14,y-2,28,4,'#14151f9a');
  paintStationSpirit(f,x,y,atlas,pose);
  ctx.save();ctx.translate(x,y);ctx.imageSmoothingEnabled=false;
  if(!f.hp)ctx.globalAlpha=clamp((1-f.fade)/.48,0,1);
  if(f.down||!f.hp)ctx.rotate(-f.face*1.46);
  drawMotionFrame(atlas,pose,height,f.face);
  if(f.kind==='cane'&&f.attack?.type==='caneThrust'&&pose===10){
    // Silver blade runs along the forward cane pose, with the grip left visible.
    const [sx,sy,,,anchor,ground]=atlas.frames[pose], scale=motionScale(atlas,pose,height);
    const bladeX=(844-sx-anchor)*scale, bladeY=(720-sy-ground)*scale;
    poly([[bladeX,bladeY-2],[bladeX+22,bladeY-2],[bladeX+29,bladeY],[bladeX+22,bladeY+2],[bladeX,bladeY+2]],'#b6c8d3');
    stroke(bladeX,bladeY-1,bladeX+28,bladeY,1,'#f0fbff');
  }
  ctx.restore();
  return true;
}
function paintTonySmoke(x,ground,lift,face,elapsed){
  const build=easeOut((elapsed-.06)/.40);
  const fade=clamp((1.02-elapsed)/.31,0,1);
  if(!build||!fade)return;
  ctx.save();
  ctx.translate(x,ground);
  ctx.scale(face,1);
  for(let i=0;i<13;i++){
    const p=(i/13+elapsed*1.7)%1, angle=p*Math.PI*3+i*.8;
    const rx=(9+24*p)*build, px=-p*25+Math.sin(angle)*rx;
    const py=-3-p*(57+lift)*build+Math.cos(angle)*7;
    const radius=(8+p*18)*(.45+build*.55);
    const cloud=ctx.createRadialGradient(px,py,0,px,py,radius);
    cloud.addColorStop(0,'#181521');cloud.addColorStop(.4,'#4a4155');cloud.addColorStop(1,'#26212f00');
    ctx.globalAlpha=fade*Math.sin(p*Math.PI)*.64;
    ctx.fillStyle=cloud;ctx.fillRect(px-radius,py-radius,radius*2,radius*2);
  }
  const form=easeOut((elapsed-.24)/.22);
  if(form){
    ctx.translate(-13,-lift-40);ctx.scale(.36+form*.86,.36+form*.86);
    ctx.globalAlpha=fade*form*.84;
    const cloak=ctx.createLinearGradient(16,-35,-54,33);
    cloak.addColorStop(0,'#514858');cloak.addColorStop(.37,'#26212d');cloak.addColorStop(1,'#37314100');
    ctx.fillStyle=cloak;
    ctx.beginPath();ctx.moveTo(17,-24);
    ctx.bezierCurveTo(24,-40,3,-50,-8,-37);
    ctx.bezierCurveTo(-15,-21,-35,-15,-56,-11);
    ctx.quadraticCurveTo(-33,-9,-64,15);
    ctx.quadraticCurveTo(-39,5,-56,30);
    ctx.quadraticCurveTo(-29,15,-44,38);
    ctx.bezierCurveTo(-8,17,4,15,11,-1);
    ctx.quadraticCurveTo(28,-1,38,-11);
    ctx.quadraticCurveTo(23,-16,13,-13);
    ctx.closePath();ctx.fill();
    ctx.fillStyle='#0e0c14';
    ctx.beginPath();ctx.ellipse(8,-28,8,11,.39,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}
function paintTonyGroup(f){
  const tony=f.kind==='tony', a=f.attack, clean=tony&&bossFrames.tonyClean;
  const atlas=tony?(clean||bossFrames.tonyBase):bossFrames[f.kind];
  if(!atlas)return false;
  let pose=0, lift=0;
  if(clean&&f.hp&&!f.down){
    if(a?.type==='tonyFlurry'){
      pose=!a.landed?4:a.elapsed>attacks.tonyFlurry.wind+.48?7:a.pulses%2?5:6;
    }else if(a?.type==='tonyReaper'){
      pose=a.elapsed<.25?8:a.elapsed<.47?9:a.elapsed<.66?10:11;
      const arc=clamp((a.elapsed-.23)/.50,0,1);
      lift=Math.round(20*Math.sin(arc*Math.PI));
    }else if(gaitActive(f)){
      pose=[1,2,3,2][Math.floor(f.gaitDistance/10)%4];
    }
  }
  const height=tony?76:62, x=f.x-camera,y=f.y;
  rect(x-13,y-2,26,4,'#10172880');
  if(tony&&a?.type==='tonyReaper'&&f.hp&&!f.down)paintTonySmoke(x,y,lift,f.face,a.elapsed);
  ctx.save();ctx.translate(x,y-lift);ctx.imageSmoothingEnabled=false;
  if(!f.hp)ctx.globalAlpha=clamp((1-f.fade)/.48,0,1);
  if(!f.hp||f.down)ctx.rotate(-f.face*1.47);
  else if(f.stun)ctx.rotate(-f.face*.13);
  else if(!tony)poseAttackBeat(f);
  if(!tony&&gaitActive(f))drawAtlasGait(atlas,0,height,f.face,1,f);
  else drawMotionFrame(atlas,pose,height,f.face);
  ctx.restore();
  return true;
}
function paintSpecialBoss(f) {
  const x=Math.round(f.x-camera), y=Math.round(f.y), chain=f.kind==='chain';
  if(x<-105||x>W+105) return;
  const atlas=bossFrames[f.kind+'New']??bossFrames[f.kind], sprite=art[f.kind], a=f.attack, wind=a&&!a.landed, flat=!f.hp;
  const spec=attacks[a?.type];
  const active=a?.landed && a.elapsed<spec.wind+.18;
  const vestPose=f.kind==='gentleman'&&bossFrames.vestGait?vestMotionPose(f):null;
  const stride=vestPose===null&&f.walk?Math.sin(f.step*1.4):0;
  const height=bosses[f.kind].height??(chain?65:76);
  if(atlas||sprite){
    rect(x-18,y-2,36,4,'#0f172a99');
    paintBossSpirit(f,x,y);
    ctx.save();
    if(flat)ctx.globalAlpha=clamp((1-f.fade)/.36,0,1);
    else if(f.entry>0)ctx.globalAlpha=.56;
    const offset=active&&!chain?8*f.face:0;
    const jump=clamp(f.airTime/.55,0,1);
    const lift=f.airTime?96*jump*(1-jump):spec?.lift?spec.lift*clamp(1-Math.abs(a.elapsed-spec.wind)/.21,0,1):0;
    ctx.translate(x+offset,y+(flat?-4:-Math.round(Math.abs(stride)*3))-lift);
    ctx.imageSmoothingEnabled=false;
    poseAttackBeat(f);
    if(atlas){
      const pose=bossPose(f);
      const widthFactor=bosses[f.kind].width??1;
      if(vestPose!==null)drawMotionFrame(bossFrames.vestGait,vestPose,height,f.face,widthFactor);
      else if(gaitActive(f))drawAtlasGait(atlas,motionRoles[f.kind].walk,height,f.face,widthFactor,f);
      else drawMotionFrame(atlas,pose,height,f.face,widthFactor);
      if(chain && pose===7) paintChainSweep(atlas.frames[pose],height/atlas.frames[0][3],a,spec);
    }else{
      const width=Math.round(height*sprite.naturalWidth/sprite.naturalHeight);
      ctx.scale(-f.face,1);
      ctx.rotate(flat?-1.35:wind?.13:active?-.17:f.stun?.12:stride*.035);
      ctx.drawImage(sprite,-Math.round(width*.51),-height,width,height);
    }
    ctx.restore();
  }else{
    paintFighter({...f,kind:'boss'});
    const hand=x+f.face*15;
    if(chain){
      for(let i=0;i<5;i++)rect(hand+i*f.face,y-27+i*4,3,3,i%2?'#a3aeb9':'#d3dee2');
    }else if(f.kind==='bat'){
      stroke(hand,y-29,hand+f.face*11,y-61,5,'#768798');
      stroke(hand+1,y-32,hand+f.face*11+1,y-60,2,'#e5e9ee');
    }
  }
  if(a&&spec&&spec.bolt&&a.elapsed<spec.end&&!flat) paintBossLightning(x,y,height,f.face,a,spec,f.kind);
  if(wind){
    const reach=spec.reach+(spec.dash??0)*clamp(spec.wind-a.elapsed,0,.19);
    const start=f.face===1?x:x-reach;
    rect(start,y-1,reach,2,chain?'#ffb76588':'#ff6d7088');
    rect(x-2,y-height-9,4,6,chain?'#ffc479':'#ff777c');
    rect(x-2,y-height-1,4,2,chain?'#ffc479':'#ff777c');
    if(spec.name)label(spec.name,clamp(x-spec.name.length*4,4,W-82),y-height-23,9,'#fff1c5');
  }
  if(a?.type==='burst' && a.landed && a.pulses>0 && a.elapsed<spec.wind+.43){
    const frame=a.elapsed-spec.wind-(a.pulses-1)*.15;
    if(frame<.085) {
      const d=f.face, end=clamp(x+d*spec.reach,0,W);
      stroke(x+d*31,y-42,end,y-42,1,'#ffc47a');
      poly([[x+d*30,y-42],[x+d*41,y-49],[x+d*37,y-42],[x+d*43,y-36],[x+d*32,y-40]],'#ffb04a');
    }
    return;
  }
  if(a?.type==='palm') return;
  if(active && !chain){
    const reach=attacks[a.type].reach, d=f.face;
    const amount=1-(a.elapsed-attacks[a.type].wind)/.18;
    ctx.save();ctx.globalAlpha=Math.max(0,amount);
    if(f.kind==='bat'){
      poly([[x+d*5,y-72],[x+d*35,y-61],[x+d*reach,y-21],[x+d*54,y-9],
        [x+d*39,y-39],[x+d*18,y-59]],'#f2b565');
      rect(x+d*reach-8,y-7,16,3,'#f7c27f');
    }else if(a.type==='clawRush'){
      for(let i=0;i<3;i++)stroke(x+d*10,y-22-i*8,x+d*reach,y-30-i*8,2,'#bfe6f2');
    }else if(a.type==='belly'){
      ctx.strokeStyle='#ffcc87';ctx.lineWidth=3;ctx.beginPath();
      ctx.ellipse(x+d*21,y-29,19,12,0,d===1?-1.1:2,d===1?1.1:4.2);ctx.stroke();
    }else{
      const h=a.type==='flyKick'?y-45:y-35;
      ctx.strokeStyle=spec.bolt||'#ffb35c';ctx.lineWidth=2;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(x+d*8,h+7);ctx.quadraticCurveTo(x+d*reach*.7,h-11,x+d*reach,h+2);ctx.stroke();
    }
    ctx.restore();
  }
}
const costume = {
  player:null,
  thug:[165,62,75],
  rush:[168,116,49],
  boss:[119,81,149]
};
function artCanvas(w,h) {
  const c=document.createElement('canvas');
  c.width=w;
  c.height=h;
  return c;
}
function unpackCast(sheet) {
  const cuts=[0,.238,.50,.75,1].map(x=>Math.round(x*sheet.naturalWidth));
  const cellH=Math.floor(sheet.naturalHeight/2);
  const frames=Array.from({length:8},(_,i)=>{
    const offset=cuts[i%4],cellW=cuts[i%4+1]-offset;
    const c=artCanvas(cellW,cellH);
    const g=c.getContext('2d',{willReadFrequently:true});
    g.clearRect(0,0,cellW,cellH);
    g.drawImage(sheet,offset,Math.floor(i/4)*cellH,cellW,cellH,0,0,cellW,cellH);
    const pixels=g.getImageData(0,0,cellW,cellH);
    const px=pixels.data;
    let left=cellW, right=0, top=cellH, bottom=0;
    for(let y=0;y<cellH;y++) for(let x=0;x<cellW;x++){
      const n=(y*cellW+x)*4, r=px[n], green=px[n+1], b=px[n+2];
      if(px[n+3]<30 || (r>105 && b>85 && r-green>43 && b-green>42)){
        px[n+3]=0;
      }else{
        left=Math.min(left,x); right=Math.max(right,x);
        top=Math.min(top,y); bottom=Math.max(bottom,y);
      }
    }
    if(right-left<12 || bottom-top<12) return null;
    const w=right-left+1, h=bottom-top+1;
    return Object.fromEntries(Object.entries(costume).map(([kind,hue])=>{
      const sprite=artCanvas(w,h);
      const sg=sprite.getContext('2d');
      const variant=new ImageData(new Uint8ClampedArray(px),cellW,cellH);
      if(hue) for(let n=0;n<variant.data.length;n+=4){
        const [r,green,b,a]=variant.data.subarray(n,n+4);
        if(a && green-r>8 && b-r>9 && green>b*.60 && b>green*.81){
          const lum=(green+b)*.5;
          for(let channel=0;channel<3;channel++) variant.data[n+channel]=clamp(lum+(hue[channel]-112)*.91,7,248);
        }
      }
      sg.putImageData(variant,-left,-top);
      return [kind,sprite];
    }));
  });
  return frames.every(Boolean) ? frames : null;
}
function paintRepairShop() {
  if(!art.street || (mode!=='title' && (camera<=635 || camera>=1210))) return;
  const image=art.street;
  const blend=mode==='title'?1:Math.min(clamp((camera-635)/83,0,1),clamp((1210-camera)/118,0,1));
  const slide=mode==='title'?83:(camera-635)*.32;
  const cropW=Math.round(image.naturalWidth*.94);
  const left=Math.round(Math.min(image.naturalWidth-cropW,slide/100*(image.naturalWidth-cropW)));
  ctx.save();
  ctx.globalAlpha=blend;
  ctx.imageSmoothingEnabled=false;
  const curb=Math.round(image.naturalHeight*.629);
  ctx.drawImage(image,left,0,cropW,curb,-5,-2,W+10,154);
  ctx.drawImage(image,left,curb,cropW,image.naturalHeight-curb,-5,152,W+10,H-148);
  ctx.restore();
}
function loadActionSheets(){
  const groups=[
    {ato:[[65,18,240,288],[350,18,548,285],[622,18,867,285],[901,16,1150,285],[1220,16,1400,285],[1447,173,1764,266]],
    maskNew:[[43,305,246,581],[350,305,532,580],[624,375,799,575],[873,347,1175,578],[1189,326,1409,579],[1445,477,1764,566]],
    gentlemanNew:[[40,598,246,878],[292,615,557,872],[597,597,845,875],[851,647,1112,870],[1168,596,1436,875],[1445,735,1757,874]]},
    {guardNew:[[85,491,347,850],[535,491,800,853],[966,465,1251,853],[1425,590,1670,851]],
    tossNew:[[14,100,241,391],[900,100,1111,397]]},
    {moveNew:[[64,24,256,327],[418,45,682,328],[715,92,1048,323],[1082,71,1430,324],
      [72,446,261,660],[365,453,720,659],[717,365,1061,643],[1111,444,1365,660],
      [47,808,295,1053],[401,742,615,1049],[709,733,1017,1048],[1070,765,1421,1048]]},
    {hurtNew:[[86,24,287,320],[414,31,618,320],[749,37,995,321],[1120,31,1338,322],
      [54,375,343,651],[350,445,686,651],[698,527,1039,651],[1056,574,1422,652],
      [78,720,303,1039],[407,743,624,1039],[771,773,974,1041],[1086,738,1325,1042]]},
    {atoWalk:[[58,8,381,423,219,424],[532,8,753,423,667,424],
      [1027,8,1182,424,1106,425],[1426,6,1636,423,1551,424],
      [58,445,383,868,219,869],[533,445,740,868,657,869],
      [1027,445,1180,868,1106,869],[1420,444,1649,868,1551,869]]},
    {atoIdle:[[0,0,1024,1536,538]]},
    {heroJump:[[91,112,264,356,179,356],[467,49,621,356,541,356],[814,0,999,250,904,250],[1178,99,1347,356,1262,356],
      [55,466,286,711,172,711],[406,405,658,701,528,701],[775,375,1018,639,907,639],[1128,454,1365,711,1242,711],
      [84,741,255,1021,171,1021],[419,736,605,998,525,998],[739,736,1055,980,837,980],[1149,740,1337,1002,1240,1002]]},
    {heroGuard:[[64,93,325,484],[426,87,662,484],[786,90,1022,484],[1148,116,1378,484],
      [64,635,306,1026],[425,672,659,1026],[786,707,1019,1026],[1148,634,1380,1026]]},
    {ringHero:[[59,8,364,432,212,432],[477,25,810,432,621,432],[885,39,1338,432,1065,432],[1387,8,1696,432,1534,432],
      [63,450,355,872,204,872],[444,451,769,872,588,872],[885,452,1140,872,1016,872],[1384,443,1709,872,1530,872]]},
    {ringGait:[[74,12,344,429,212,428],[519,10,787,430,631,429],[936,18,1241,429,1089,428],[1417,10,1700,430,1542,429],
      [34,480,373,868,223,866],[474,480,801,829,629,866],[900,493,1268,866,1107,866],[1368,487,1708,799,1544,866]]},
    {tingGait:[[79,6,375,418,207,416],[577,4,757,418,661,416],[963,6,1263,418,1094,416],[1465,4,1655,418,1544,416],
      [20,476,384,862,210,860],[500,457,822,798,658,860],[897,474,1284,862,1107,860],[1385,460,1709,808,1545,860]]},
    {vestGait:[[62,20,363,404,204,399],[529,15,806,406,662,402],[936,20,1270,405,1084,400],[1405,14,1665,406,1533,402],
      [13,529,401,852,206,849],[451,522,866,852,658,849],[927,478,1287,786,1084,849],[1355,528,1726,853,1532,851]]},
    {boarSpirit:[[0,0,724,724]],dragonSpirit:[[724,0,1448,724]],scorpionSpirit:[[1448,0,2172,724]]},
    {tonyBase:[[122,5,283,436,208,434]]},
    {tonyFlurry:[[125,5,309,438,209,433],[550,5,879,439,644,434],[974,5,1326,438,1078,433],[1462,6,1630,438,1543,433]]},
    {tonyWalk:[[55,25,514,697,276,688],[683,25,935,697,817,689],[1153,25,1501,697,1356,689],[1781,25,2017,697,1898,689]]},
    {tonyReaper:[[33,213,387,701,213,694],[468,61,870,577,691,569],[962,30,1778,565,1160,552],[1766,170,2117,704,1936,694]]},
    {tonyGuardA:[[756,190,889,624,824,620]],tonyGuardB:[[889,126,1041,624,961,620]],tonyGuardC:[[1041,182,1180,624,1108,620]]},
    {atoMotion:[[110,12,380,268,247,261],[600,7,837,227,713,245],[1064,20,1353,268,1216,260],[161,274,335,540,248,535],[605,285,830,540,727,534],[1083,320,1341,540,1213,533],[141,544,354,800,244,790],[530,544,893,732,653,772],[1105,594,1355,801,1211,791],[161,810,343,1044,253,1040],[565,810,865,1065,717,1059],[1069,860,1346,1075,1209,1065]]},
    {fireDragon:[[105,0,708,887]],thunderEagle:[[827,0,1774,887]]},
    {tonyClean:[[2,2,360,360,181],[364,2,722,360,528],[726,2,1084,360,900],[1088,2,1446,360,1268],[2,364,360,722,151],[364,364,722,722,495],[726,364,1084,722,862],[1088,364,1446,722,1267],[2,726,360,1084,150],[364,726,722,1084,515,1001],[726,726,1084,1084,856,1001],[1088,726,1446,1084,1246]]}
    ,{mamba:[[1,1,311,314,157,294],[313,1,623,314,455,295],[625,1,934,314,754,295],[936,1,1246,314,1067,295],[1,316,311,630,152,599],[313,316,623,630,467,599],[625,316,934,630,755,599],[936,316,1246,630,1070,599],[1,632,311,945,141,914],[313,632,623,945,446,914],[625,632,934,945,746,914],[936,632,1246,945,1048,914],[1,947,311,1260,128,1237],[313,947,623,1260,403,1237],[625,947,934,1260,756,1237],[936,947,1246,1260,1070,1237]]},
    {cane:[[1,1,311,315,147,297],[313,1,622,315,452,297],[624,1,934,315,752,297],[936,1,1245,315,1060,297],[1,317,311,631,158,605],[313,317,622,631,449,605],[624,317,934,631,761,605],[936,317,1245,631,1086,605],[1,633,311,946,115,916],[313,633,622,946,421,916],[624,633,934,946,724,916],[936,633,1245,946,1056,916],[1,948,311,1262,117,1243],[313,948,622,1262,402,1243],[624,948,934,1262,759,1243],[936,948,1245,1262,1090,1243]]}
  ];
  for(const [index,entries] of groups.entries()){
    const image=new Image();
    image.onload=()=>{
      const clean=artCanvas(image.naturalWidth,image.naturalHeight);
      const g=clean.getContext('2d');
      g.drawImage(image,0,0);
      const pixels=g.getImageData(0,0,clean.width,clean.height);
      const data=pixels.data;
      for(let p=0;p<data.length;p+=4){
        if(data[p]-data[p+1]>75 && data[p+2]-data[p+1]>70) data[p+3]=0;
      }
      g.putImageData(pixels,0,0);
      for(const [kind,boxes] of Object.entries(entries)){
        const frames=boxes.map(([x0,y0,x1,y1,pivot=(x0+x1)/2,baseline])=>{
          let left=x1,top=y1,right=x0,bottom=y0;
          for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++){
            if(data[(y*clean.width+x)*4+3]<32) continue;
            left=Math.min(left,x);right=Math.max(right,x);
            top=Math.min(top,y);bottom=Math.max(bottom,y);
          }
          if(right<=left||bottom<=top) return null;
          return [left,top,right-left+1,bottom-top+1,Math.round(pivot-left),baseline===undefined?bottom-top+1:baseline-top,1];
        });
        if(frames.every(Boolean)){
          const profile=kind==='mamba'||kind==='cane'?{standing:frames[8][3]}:fighterArtScale[kind];
          bossFrames[kind]={image:clean,frames,profile};
        }
      }
    };
    image.src=byId('actionSheet'+index).textContent.trim();
  }
}
function actionPose(f){
  const a=f.attack;
  if(f.hurtTime){
    const part=1-f.hurtTime/f.hurtLength;
    if(f.hurtKind==='getup') return ['moveNew',part<.5?8:9];
    if(f.hurtKind==='fall') return ['hurtNew',4+Math.min(3,Math.floor(part*5))];
    if(f.hurtKind==='body') return ['hurtNew',8+Math.min(3,Math.floor(part*4))];
    return ['hurtNew',1+Math.min(2,Math.floor(part*3))];
  }
  if(!f.hp||f.down) return ['hurtNew',7];
  if(f.guardFlash) return ['guardNew',2];
  if(f.guardTime) return ['guardNew',direction()[1]>0?3:1];
  if(f.dodge) return ['moveNew',f.retreat?(f.dodge>.07?0:1):2,f.retreat&&f.dodge>.07?5:0];
  if(!a) return null;
  if(a.type==='counterPalm')return ['moveNew',a.landed?3:2];
  if(a.type==='lowSweep')return ['moveNew',a.landed?5:4];
  if(a.type==='diveKick')return ['moveNew',a.elapsed<.12?4:a.elapsed<.36?6:7,a.elapsed>=.12&&a.elapsed<.36?12:0];
  if(a.type==='doublePalm')return ['moveNew',a.landed?11:10];
  if(a.type==='heroThrow')return ['tossNew',a.elapsed<.22?0:1];
  return null;
}


const motionRoles={
  ahTing:{base:'heroLeather',idle:0,walk:1,run:6,attack:2,kick:3,hurt:4,down:5,guard:0,jump:8,grab:2},
  ato:{base:'ato',idle:0,walk:1,run:1,attack:2,kick:3,hurt:4,down:5,guard:0,jump:3,grab:2},
  ring:{base:'ringHero',idle:0,walk:0,run:1,attack:2,kick:2,hurt:1,down:0,guard:1,jump:1,grab:1},
  boss:{base:'cast',idle:0,walk:1,run:6,attack:2,kick:3,hurt:4,down:5,guard:0,jump:3,grab:2},
  thug:{base:'cast',idle:0,walk:1,run:6,attack:2,kick:3,hurt:4,down:5,guard:0,jump:3,grab:2},
  rush:{base:'cast',idle:0,walk:1,run:6,attack:2,kick:3,hurt:4,down:5,guard:0,jump:3,grab:2}
};
for(const kind of Object.keys(bosses)){
  if(motionRoles[kind])continue;
  motionRoles[kind]={base:kind,idle:0,walk:1,run:['mask','gentleman'].includes(kind)?1:6,
    attack:2,kick:3,hurt:kind==='gentleman'?0:4,down:5,guard:kind==='mask'?2:0,jump:1,grab:kind==='gentleman'?4:2};
}
function jumpVisual(f,atlas){
  const t=f.airTime, airborne=clamp((t-.045)/.415,0,1), lift=Math.round(36*4*airborne*(1-airborne));
  const attack=f.attack?.type==='airKick'?f.attack:null;
  if(f.hero==='ahTing'&&bossFrames.heroJump){
    const base=f.airDirection?4:0;
    const pose=attack?(attack.elapsed<.065?9:attack.elapsed<.16?10:11):
      base+(t<.045?0:t<.14?1:t<.46?2:3);
    return [bossFrames.heroJump,pose,lift];
  }
  if(f.hero==='ato'&&bossFrames.atoMotion){
    const pose=attack&&attack.landed?7:t<.06||t>=.46?8:6;
    return [bossFrames.atoMotion,pose,lift];
  }
  const role=motionRoles[f.hero??f.kind]??motionRoles.ahTing;
  return [atlas,attack&&attack.landed?role.kick:t>=.46?role.guard:role.jump,lift];
}
function attachedSpiritTexture(asset,x,y,height,face,alpha,anchorX,anchorY){
  const atlas=bossFrames[asset];
  if(!atlas||alpha<=0||height<=0)return;
  const [sx,sy,sw,sh]=atlas.frames[0], width=height*sw/sh;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(face,1);
  ctx.globalCompositeOperation='lighter';
  ctx.imageSmoothingEnabled=true;
  ctx.globalAlpha=alpha;
  ctx.drawImage(atlas.image,sx,sy,sw,sh,-width*anchorX,-height*anchorY,width,height);
  ctx.restore();
}
function motionPoint(atlas,pose,height,widthFactor,[x,y]){
  const [sx,sy,,,anchor,ground,dir]=atlas.frames[pose];
  const scale=motionScale(atlas,pose,height);
  return [(Math.round(-anchor*scale*widthFactor)+(x-sx)*scale*widthFactor)*dir,
    Math.round(-ground*scale)+(y-sy)*scale];
}
function paintHeroSpirit(f,x,y,face,atlas,pose,height,physique,front){
  const a=f.attack;
  if(!a||f.stun||f.down||!f.hp)return;
  const t=a.elapsed, fire=f.hero==='ahTing'&&a.type==='uppercut';
  const eagle=f.hero==='ato'&&a.type==='eagleKick';
  if(!fire&&!eagle)return;
  const alpha=fire?clamp(t/.12,0,1)*clamp((.55-t)/.17,0,1):clamp(t/.14,0,1)*clamp((.49-t)/.14,0,1);
  if(!alpha)return;
  // Each landmark is in the same source coordinates as the painted frame.
  const point=fire?{0:[43,21],8:[16,280],9:[142,245],10:[243,267],11:[371,279]}[pose]:
    {6:[326,740],7:[877,617],8:[1340,783]}[pose];
  if(!point)return;
  const [dx,dy]=motionPoint(atlas,pose,height,physique,point);
  const tipX=x+face*dx, tipY=y+dy;
  const hot=fire?'#ff8422':'#79afff', core=fire?'#fff1aa':'#dcfbff';
  if(!front){
    const extent=fire?52+108*easeOut((t-.065)/.17):49+61*easeOut((t-.10)/.17);
    const fit=Math.min(extent,Math.max(12,(tipY-3)/(fire?.28:.88)));
    attachedSpiritTexture(fire?'fireDragon':'thunderEagle',tipX,tipY,fit,face,alpha*.92,fire?.60:.96,fire?.26:.87);
    return;
  }
  ctx.save();ctx.globalCompositeOperation='lighter';
  const glow=ctx.createRadialGradient(tipX,tipY,0,tipX,tipY,fire?18:23);
  glow.addColorStop(0,core);glow.addColorStop(.25,hot);glow.addColorStop(1,'#00000000');
  ctx.globalAlpha=alpha*.84;ctx.fillStyle=glow;
  ctx.beginPath();ctx.arc(tipX,tipY,fire?18:23,0,Math.PI*2);ctx.fill();
  if(eagle){
    const random=boltRng(Math.floor(t*36)+83);
    for(let strand=0;strand<3;strand++){
      strokeBolt(boltPoints(x-face*(12+strand*8),y-45-strand*7,tipX,tipY,random,6,5),strand===1?'#a38aff':core,alpha*.85);
    }
  }else{
    ctx.lineCap='round';ctx.lineWidth=2.5;ctx.strokeStyle=core;
    for(let i=0;i<3;i++){
      ctx.beginPath();ctx.moveTo(tipX-face*(5+i*3),tipY+7);
      ctx.quadraticCurveTo(tipX-face*(16+i*2),tipY+18,tipX-face*(6+i*6),tipY+25+i*3);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function paintLeatherHero(f){
  const role=motionRoles[f.hero??f.kind]??motionRoles.ahTing;
  let atlas=bossFrames[role.base]??bossFrames.heroLeather;
  const a=f.attack, alternate=f.hero==='ato'&&atlas===bossFrames.ato, ring=f.kind==='ring'&&atlas===bossFrames.ringHero;
  const x=Math.round(f.x-camera), y=Math.round(f.y);
  const physique=f.kind==='player'?(f.hero==='ato'?1.02:1.14):1;
  const height=ring?71:67;
  let pose=0, lift=0, face=f.face;
  if(!f.hp || f.down) pose=5;
  else if(f.stun) pose=4;
  else if(f.dodge) pose=6;
  else if(a?.type==='uppercut'){
    const [phase,jump]=uppercutFrame(a.elapsed);
    pose=[8,8,9,9,9,10,11,0][phase];
    lift=jump;
  }else if(a?.type==='groundClaw'){
    pose=a.elapsed<.1?0:a.elapsed<attacks.groundClaw.wind+.21?7:0;
  }else if(a?.landed && a.elapsed<attacks[a.type].wind+.14){
    pose=['kick','spin'].includes(a.type)?3:2;
    if(a.type==='spin' && Math.floor(a.elapsed*20)%2) face=-face;
  }else if(f.walk){
    pose=Math.floor(f.step*.64)%2===0?1:6;
  }
  const action=actionPose(f);
  if(f.airTime){
    [atlas,pose,lift]=jumpVisual(f,atlas);
  }else if(f.hero==='ahTing'&&f.hp&&!f.down&&!f.stun&&(f.guardTime||f.guardFlash)&&bossFrames.heroGuard){
    atlas=bossFrames.heroGuard;
    pose=f.guardFlash?3:guardHeld>.24?6:2;
  }else if(ring){
    pose=!f.hp||f.down?role.down:f.stun?role.hurt:f.guardTime?role.guard:
      a?.type==='ringCast'?(a.elapsed<.23?4:a.elapsed<.34?5:6):
      rings.some(shot=>shot.owner===f)?6:f.ringCatch?7:
      a?(a.elapsed<.13?0:!a.landed?1:a.elapsed<.44?2:3):f.walk?(Math.floor(f.step)%2?role.run:role.walk):role.idle;
  }else if(!alternate && action && bossFrames[action[0]]){
    atlas=bossFrames[action[0]];
    pose=action[1];
    lift=action[2]??0;
  }else if(alternate){
    const dedicated=bossFrames.atoMotion;
    if(!f.hp||f.down) pose=5;
    else if(dedicated&&(f.guardTime||f.guardFlash)&&!f.stun){
      atlas=dedicated;pose=f.guardFlash?5:4;
    }else if(dedicated&&(a?.type==='eagleKick'||a?.type==='flipKick')){
      const arc=clamp(a.elapsed/.49,0,1);
      lift=Math.round(Math.sin(arc*Math.PI)*(a.type==='flipKick'?40:32));
      atlas=dedicated;
      pose=(a.type==='eagleKick'?6:9)+(a.elapsed<attacks[a.type].wind-.034?0:a.elapsed<.43?1:2);
    }else if(dedicated&&gaitActive(f)&&f.run){
      atlas=dedicated;pose=Math.floor(f.gaitDistance/10)%3;
    }
    else if(f.stun||f.guardFlash) pose=4;
    else if(f.guardTime) pose=0;
    else if(a) pose=a.elapsed<attacks[a.type].wind?1:
      ['kick','spin','lowSweep','diveKick','uppercut'].includes(a.type)?3:2;
    else if(f.walk && !f.dodge && bossFrames.atoWalk){
      atlas=bossFrames.atoWalk;
      pose=Math.floor(f.walkDistance/10);
    }else if(!f.walk && !f.dodge && dedicated){
      // The standing pose and both guards were drawn together.
      atlas=dedicated;
      pose=3;
    }else if(!f.walk && !f.dodge && bossFrames.atoIdle){
      atlas=bossFrames.atoIdle;
      pose=0;
    }else pose=f.walk||f.dodge?1:0;
  }
  ctx.save();
  if(!f.hp) ctx.globalAlpha=clamp((1-f.fade)/.36,0,1);
  else if(f.inv>.22 && !f.dodge && Math.floor(time*22)%2===0) ctx.globalAlpha=.56;
  const walking=atlas===bossFrames.atoWalk;
  const shadow=pose===5&&!walking?30:15;
  rect(x-shadow,y-2,shadow*2,4,'#10172880');
  const drawY=y-lift+(pose===0 && !walking && Math.floor(time*4)%4===0?1:0);
  paintHeroSpirit(f,x,drawY,face,atlas,pose,height,physique,false);
  ctx.translate(x,drawY);
  ctx.imageSmoothingEnabled=false;
  if(!f.airTime&&a?.type!=='uppercut'&&a?.type!=='eagleKick')poseAttackBeat(f);
  if(ring&&(!f.hp||f.down))ctx.rotate(-face*Math.PI/2);
  else if(ring&&f.stun)ctx.rotate(-face*.15);
  const dedicated=atlas===bossFrames.atoMotion;
  const authored=ring?bossFrames.ringGait:f.hero==='ahTing'?bossFrames.tingGait:null;
  if(gaitActive(f)&&authored){
    const phase=Math.floor(gaitPhase(f)/2)+(f.run?4:0);
    drawMotionFrame(authored,phase,height,face,physique);
  }else if(!dedicated&&gaitActive(f)&&(!walking||f.run)){
    drawAtlasGait(atlas,walking?1:role.walk,height,face,physique,f);
  }else drawMotionFrame(atlas,pose,height,face,physique);
  ctx.restore();
  paintHeroSpirit(f,x,drawY,face,atlas,pose,height,physique,true);
}
function drawAtlasFighter(f){
  if(!art.cast) return false;
  const x=Math.round(f.x-camera), y=Math.round(f.y);
  if(x<-80 || x>W+80) return true;
  const boss=f.kind==='boss', fast=f.kind==='rush', a=f.attack;
  const flat=f.down>0||f.hp===0;
  const wind=a && a.elapsed<attacks[a.type].wind;
  const spinning=a?.type==='spin' && a.landed && a.elapsed<.42;
  const contact=a && a.landed && (spinning || a.elapsed<attacks[a.type].wind+.125);
  const kick=a && (a.type==='kick'||a.type==='rush'||a.type==='spin');
  let pose=0;
  if(flat) pose=5;
  else if(f.guardTime||f.guardFlash) pose=motionRoles[f.kind]?.guard??0;
  else if(f.airTime) pose=motionRoles[f.kind]?.jump??3;
  else if(f.stun>0) pose=4;
  else if(f.dodge>0) pose=6;
  else if(contact) pose=kick?3:2;
  else if(wind) pose=7;
  else if(gaitActive(f)) pose=1;
  const sprite=art.cast[pose][f.kind];
  const s=boss?1.20:fast?.93:1;
  const body=pose===5?17:pose===6?48:pose===3?60:62;
  const h=Math.round(body*s), w=Math.round(h*sprite.width/sprite.height*(boss?1.14:1));
  const pivot=[.48,.48,.36,.34,.52,.50,.48,.47][pose];
  ctx.save();
  if(f.hp===0) ctx.globalAlpha=clamp((1-f.fade)/.36,0,1);
  else if(f.entry>0) ctx.globalAlpha=.55;
  else if(f.inv>.22 && f.kind==='player' && !f.dodge && Math.floor(time*22)%2===0) ctx.globalAlpha=.56;
  const shadow=flat?Math.min(31,w*.32):14*s;
  rect(x-shadow,y-3,shadow*2,5,'#0a102263');
  rect(x-shadow*.74,y+2,shadow*1.48,2,'#0a10225c');
  const jump=clamp(f.airTime/.55,0,1);
  ctx.translate(x,y-96*jump*(1-jump));
  poseAttackBeat(f);
  const facing=spinning && Math.floor((a.elapsed-attacks.spin.wind)*17)%2===1?-f.face:f.face;
  ctx.scale(facing,1);
  ctx.imageSmoothingEnabled=false;
  const bob=pose===0&&f.kind!=='boss'&&Math.floor(time*4)%4===0?1:0;
  if(gaitActive(f))drawGaitSprite(sprite,0,0,sprite.width,sprite.height,sprite.width*pivot,sprite.height,w,h,f);
  else ctx.drawImage(sprite,-Math.round(w*pivot),-h+1+bob,w,h);
  ctx.restore();
  if(wind && f.kind!=='player'){
    const top=y-h-10, ink=boss?'#ff727c':'#fac36e';
    rect(x-4,top-2,9,15,'#171b2c');
    rect(x-1,top,3,6,ink); rect(x-1,top+8,3,2,ink);
  }
  if(!boss && f.kind!=='player' && !flat && !wind && f.hp<f.max){
    rect(x-10,y-h-7,21,4,'#171b2c');
    rect(x-9,y-h-6,19*f.hp/f.max,2,palettes[f.kind][3]);
  }
  return true;
}
function impactFlash() {
  if(!impact) return;
  const x=Math.round(impact.x-camera), y=Math.round(impact.y);
  const size=impact.power?19:12;
  const n=Math.round(size*(1-impact.age/.17));
  if(n<5) return;
  poly([[x-n,y+4],[x-4,y-2],[x-7,y-n],[x+1,y-5],[x+n,y-8],[x+5,y+1],
    [x+n-2,y+n-5],[x+1,y+6],[x-7,y+n]],'#f3a24c');
  poly([[x-n/2,y+2],[x-3,y-2],[x,y-n/2],[x+2,y-3],[x+n/2,y-4],[x+4,y+1],
    [x+n/2,y+6],[x,y+3],[x-4,y+7]],'#ffd98a');
}

function render() {
  ctx.save();
  if(shake>0 && mode==='play') ctx.translate(Math.round(Math.sin(time*137)*shake),Math.round(Math.cos(time*111)*shake*.5));
  if(!paintImportedStage()){
    scenery();
    paintRepairShop();
  }
  for(const d of drops){
    const x=d.x-camera, y=d.y-Math.round(Math.sin(time*6)*2);
    rect(x-9,d.y,18,3,'#111827');rect(x-8,y-12,16,11,'#e9ddc6');
    rect(x-8,y-12,16,2,'#fff1d8');rect(x-2,y-10,4,7,'#b74754');rect(x-4,y-8,8,3,'#b74754');
  }
  const cast=mode==='title'
    ? [fighter('thug',455,181),fighter('rush',385,218),fighter('player',313,215),fighter('boss',463,242)]
    : [player,...foes];
  paintGroundClaws();
  for(const ring of rings){
    ctx.save();ctx.translate(ring.x-camera,ring.y-37);
    redCyclone(0,0,ring.age,ring.returning?13:16,.95);
    ctx.rotate(ring.age*22);ctx.strokeStyle='#ffc6a8';ctx.lineWidth=3;ctx.beginPath();
    ctx.ellipse(0,0,10,6,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  const holder=grabbingEnemy();
  cast.sort((a,b)=>a.y-b.y).forEach(f=>{
    if(f===player&&holder){
      ctx.save();ctx.translate(0,-Math.round(10+16*clamp((holder.attack.elapsed-.39)/.27,0,1)));
      paintFighter(f);ctx.restore();
    }else if(player.attack?.grabbed===f || f.throwTime){
      ctx.save();
      const lift=player.attack?.grabbed===f?18:Math.sin(f.throwTime/.36*Math.PI)*24;
      ctx.translate(f.x-camera,f.y-lift);
      ctx.rotate(f.face*.46);
      ctx.translate(camera-f.x,-f.y);
      paintFighter(f);
      ctx.restore();
    }else paintFighter(f);
  });
  paintSpecialMoves();
  paintFx();
  impactFlash();
  for(const m of motes){
    const mx=m.x-camera, alpha=Math.min(1,m.life*5);
    if(m.streak){
      ctx.save(); ctx.globalAlpha=alpha;
      if(m.glow) ctx.globalCompositeOperation='lighter';
      stroke(mx,m.y,mx-m.vx*.03,m.y-m.vy*.03,m.size>2?2:1,m.color);
      ctx.restore();
    }else if(m.glow){
      ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=m.color;
      ctx.globalAlpha=Math.min(.22,m.life);
      ctx.beginPath(); ctx.arc(mx+m.size/2,m.y+m.size/2,m.size*1.7,0,6.2832); ctx.fill();
      ctx.globalAlpha=alpha;
      ctx.beginPath(); ctx.arc(mx+m.size/2,m.y+m.size/2,m.size*.55,0,6.2832); ctx.fill();
      ctx.restore();
    }else rect(mx,m.y,m.size,m.size,m.color);
  }
  if(mode==='play' && !arena && waveIndex>0){
    const x=clamp(waves[waveIndex].trigger-camera,40,W-29);
    const pulse=Math.floor(time*5)%4;
    poly([[x-13+pulse,156],[x-6+pulse,156],[x-6+pulse,151],[x+5+pulse,159],
      [x-6+pulse,166],[x-6+pulse,162],[x-13+pulse,162]],'#f5ba67');
  }
  ctx.restore();
  if(mode!=='play'||player.x<HALL||player.x>=DOJO)for(const r of rain){
    const x=((r.x+W-(time*r.s*.25+camera*.12)%W)%W);
    const y=(r.y+time*r.s)%H;
    stroke(Math.round(x),Math.round(y),Math.round(x-2),Math.round(y+r.n),1,'#a4bcc123');
    if(y>155 && Math.floor(time*11+r.x)%19===0) rect(x,y+5,4,1,'#9cacc655');
  }
}

function paintSpecialMoves() {
  const a=player.attack;
  if(a?.type==='spin' && a.landed && a.elapsed<.42){
    const x=player.x-camera, y=player.y-27;
    const fade=1-(a.elapsed-attacks.spin.wind)/(.42-attacks.spin.wind);
    ctx.save();
    ctx.globalAlpha=fade;
    ctx.strokeStyle='#f7be68';
    ctx.lineWidth=3;
    ctx.beginPath();
    ctx.ellipse(x,y,43,13,-.13,a.elapsed*18,a.elapsed*18+Math.PI*1.72);
    ctx.stroke();
    ctx.strokeStyle='#fff0c5';
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.ellipse(x,y-2,38,9,-.13,a.elapsed*18+.65,a.elapsed*18+Math.PI*1.52);
    ctx.stroke();
    ctx.restore();
  }
  for(const wave of bossWaves){
    const x=wave.x-camera, y=wave.y-38, d=wave.face;
    if(wave.owner.kind==='champion'){paintDragonWave(wave,x,y,d);continue;}
    poly([[x-25*d,y+4],[x-11*d,y-5],[x-3*d,y-10],[x+9*d,y-5],
      [x+14*d,y],[x+7*d,y+7],[x-5*d,y+9]],'#e2874d');
    poly([[x-15*d,y+3],[x-1*d,y-7],[x+8*d,y-4],[x+11*d,y],
      [x+4*d,y+5]],'#ffd380');
    rect(x+2*d-2,y-1,5,2,'#ffdca0');
  }
}

reset();
loadArt();
let last=0, accumulator=0;
const FRAME=1/120;
function frame(now){
  pollGamepad();
  const dt=last?Math.min((now-last)/1000,.05):0;last=now;
  if(mode==='title'||mode==='play') time+=dt;
  if(mode==='play'){
    accumulator+=dt;
    while(accumulator>=FRAME && mode==='play') {update(FRAME);accumulator-=FRAME;}
  }else accumulator=0;
  render(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
