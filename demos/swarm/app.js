/* Author Benliang_W. Scene editor and display of returned poses. */
'use strict';
const $=name=>document.getElementById(name), chart=new Chart($('map'));
const rad=Math.PI/180, tip=$('hint').textContent;
let cfg,clip=null,playing=false,busy=false,at=0,stamp=0,recorded=-1,drag=null;
for(let i=5;i<=12;i++)$('count').add(new Option(i+' 艘',i));
$('count').value=12;
function hint(msg=tip,error=false){$('hint').textContent=msg;$('hint').classList.toggle('error',error);}
function buttons(){
  $('scene').disabled=$('pose').disabled=busy||!!clip;
  $('play').disabled=busy||!cfg;
  $('play').textContent=busy?'计算中…':!clip?'开始仿真':playing?'暂停':at>=clip.duration?'重新播放':'继续播放';
  $('back').disabled=$('seek').disabled=busy||!clip;
}
/* Author Benliang_W. A temporary access code stays in page memory. */
const endpoint="https://swarm-demo-compute.vercel.app/api/sim";
let access='';
const login=$('login'),field=$('pass'),note=$('message');
function showLogin(text){
  access='';note.textContent=text;field.value='';
  if(!login.open)login.showModal();
  field.focus();
}
async function request(path,body){
  let res;
  try{
    res=await fetch(endpoint,{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',
      referrerPolicy:'no-referrer',redirect:'error',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+access},
      body:JSON.stringify({op:path.slice(1),input:body})});
  }catch{
    const msg='无法连接演示服务，请稍后重试。';
    if(!cfg)showLogin(msg);
    throw Error(msg);
  }
  const result=await res.json().catch(()=>null);
  if(!res.ok||!result){
    const msg=result?.error||(res.status===429?'请求频繁，请稍候重试。':'演示服务暂时不可用。');
    if(!cfg||res.status===401)showLogin(msg);
    throw Error(msg);
  }
  return result;
}
function initAccess(){
  login.addEventListener('cancel',event=>event.preventDefault());
  $('access').onsubmit=event=>{
    event.preventDefault();
    if(busy)return;
    access=field.value.trim();
    field.value='';login.close();
    if(!cfg)scene(73012);
    else hint('请重新开始仿真。');
  };
  $('logout').onclick=()=>{
    if(busy)return;
    if(cfg)reset();
    showLogin('已退出。请输入本次演示的访问码。');
  };
  showLogin('请输入报告人提供的本次访问码。');
}

const selected=()=>Number($('who').value);
const object=()=>selected()?cfg.boats[selected()-1]:cfg.target;
const heading=()=>selected()?'psi':'course';
function fields(){
  const obj=object();
  $('x').value=obj.x.toFixed(1);$('y').value=obj.y.toFixed(1);
  $('angle').value=Math.round(Math.atan2(Math.sin(obj[heading()]),Math.cos(obj[heading()]))/rad);
}
function reset(){
  clip=null;playing=false;at=0;recorded=-1;chart.reset();fields();hint();buttons();draw();
}
async function scene(seed){
  if(busy)return;
  busy=true;buttons();
  try{
    cfg=await request('/scene',{seed,n:+$('count').value,mode:$('mode').value,motion:$('motion').value,load:+$('load').value});
    $('who').replaceChildren(new Option('目标',0),...cfg.boats.map(b=>new Option('无人艇 '+String(b.id).padStart(2,'0'),b.id)));
    $('who').value=1;reset();
  }catch(err){
    if(cfg){$('count').value=cfg.boats.length;$('mode').value=cfg.mode;}
    hint(err.message,true);
  }finally{busy=false;buttons();}
}
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
$('dice').onclick=() => scene(random());
$('all').onclick=() => {$('count').value=5+random()%8;scene(random());};
$('count').onchange=$('mode').onchange=()=>scene(random());
$('motion').onchange=$('load').onchange=()=>{if(cfg){cfg.motion=$('motion').value;cfg.load=+$('load').value;}};
$('who').onchange=()=>{fields();draw();};
for(const key of ['x','y','angle'])$(key).onchange=()=>{
  const v=$(key).valueAsNumber;
  if(Number.isFinite(v)&&Math.abs(v)<=(key==='angle'?360:200)){
    object()[key==='angle'?heading():key]=key==='angle'?v*rad:v;
    hint();chart.reset();
  }else hint('请输入 ±200 m 内的坐标或 ±360° 内的角度。',true);
  fields();draw();
};
function point(e){
  const r=$('map').getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];
}
$('map').onpointerdown=e=>{
  if(!cfg||busy||clip||drag)return;
  const id=chart.hit(...point(e));if(id===null)return;
  if(id>=0)$('who').value=id;
  drag={rotate:id===-1,pointer:e.pointerId};$('map').setPointerCapture(e.pointerId);fields();draw();
};
$('map').onpointermove=e=>{
  if(!drag||drag.pointer!==e.pointerId||busy||clip)return;
  const p=chart.world(...point(e)),o=object();
  if(drag.rotate)o[heading()]=Math.atan2(p.y-o.y,p.x-o.x);
  else for(const k of ['x','y'])o[k]=Math.max(-200,Math.min(200,p[k]));
  fields();hint();draw();
};
$('map').onlostpointercapture=()=>{drag=null;draw();};
function pose(index){
  const i=Math.floor(index),f=index-i,a=clip.frames[i],b=clip.frames[i+1]||a;
  const pos=j=>a[j]+f*(b[j]-a[j]);
  const target={x:pos(0),y:pos(1)};
  const boats=cfg.boats.map(({id},k)=>{
    const j=2+3*k,delta=(b[j+2]-a[j+2]+540)%360-180;
    return {id,x:pos(j),y:pos(j+1),psi:(a[j+2]+f*delta)*rad};
  });
  return {target,boats};
}
function draw(dt=0){
  if(!cfg)return;
  let state=cfg;
  if(clip){
    const index=(clip.frames.length-1)*(at/clip.duration),i=Math.floor(index);
    if(i<recorded||i-recorded>48){chart.reset();recorded=Math.max(-1,i-48);}
    while(recorded<i)chart.record(pose(++recorded));
    state=pose(index);
  }
  chart.draw(state.boats,state.target,selected(),!clip,!!drag,dt);
  $('seek').value=at;$('time').textContent=at.toFixed(1)+' / 180 s';
  $('phase').textContent=!clip?'编辑初态':at>=clip.duration?(clip.ok?'持续围捕成功':'未达持续围捕条件'):playing?'仿真回放':'已暂停';
}
function tick(now){
  if(!playing)return;
  const dt=Math.max(0,Math.min((now-stamp)/1000,.15));stamp=Math.max(now,stamp);
  at=Math.min(clip.duration,at+dt*(+$('speed').value));
  if(at>=clip.duration){playing=false;buttons();}
  draw(dt);
  if(playing)schedule();
}
let raf=0;
function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(tick);}
$('back').onclick=reset;
$('seek').oninput=()=>{if(clip){at=+$('seek').value;playing=false;buttons();draw();}};
$('play').onclick=async()=>{
  if(busy||!cfg)return;
  if(!clip){
    busy=true;buttons();hint('正在按当前初态计算…');
    try{
      clip=await request('/run',cfg);chart.reset();recorded=-1;
      hint('可拖动时间轴查看不同阶段。选择「编辑初态」可调整场景并重新计算。');
    }catch(err){hint(err.message,true);return;}
    finally{busy=false;buttons();}
  }
  if(at>=clip.duration)at=0;
  playing=!playing;buttons();stamp=performance.now();draw();if(playing)schedule();
};
new ResizeObserver(()=>draw()).observe($('map'));
initAccess();
