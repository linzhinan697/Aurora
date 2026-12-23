'use strict';
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const header = one('#header'), menu = one('#menuButton'), links = all('nav a');
const sections = links.map(a => one(a.hash));
const icon = (button,id) => button.querySelector('use').setAttribute('href','#'+id);
function navigation(open) {
  header.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',open);
  menu.setAttribute('aria-label',open?'关闭导航':'打开导航');
  icon(menu,open?'close':'menu');
}
menu.onclick = () => navigation(!header.classList.contains('open'));
header.querySelectorAll('a').forEach(a => a.addEventListener('click',()=>navigation(false)));
document.addEventListener('click', e => { if(!header.contains(e.target)) navigation(false) });
const widthQuery = matchMedia('(max-width:740px)');
widthQuery.addEventListener('change',()=>navigation(false));
let frameRequested = false;
function position() {
  if (frameRequested) return;
  frameRequested=true;
  requestAnimationFrame(()=>{
    frameRequested=false;
    header.classList.toggle('solid',scrollY>24);
    let current = 0;
    sections.forEach((section,i)=>{ if(section.getBoundingClientRect().top<=Math.max(88,innerHeight*.32))current=i });
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)current=links.length-1;
    links.forEach((link,i)=>i===current?link.setAttribute('aria-current','location'):link.removeAttribute('aria-current'));
  });
}
window.addEventListener('scroll',position,{passive:true});
window.addEventListener('resize',position);
window.addEventListener('load',position);
position();

const skies=all('.vista'), pips=all('.pips button');
const scenes=pips.map(btn=>btn.getAttribute('aria-label'));
const {version,androidVersion,iphoneVersion}=one('#home').dataset;
const platforms={
  windows:{name:'Windows 64 位',version},
  android:{name:'安卓',version:androidVersion},
  iphone:{name:'iPhone',version:iphoneVersion}
};
const device=/iPhone|iPod/i.test(navigator.userAgent)?'iphone':
  navigator.userAgentData?.platform==='Android'||/Android/i.test(navigator.userAgent)?'android':'windows';
const platformHash=()=>['#iphone','#android'].includes(location.hash)?location.hash.slice(1):null;
function showPlatform(key){
  all('.platforms').forEach(row=>row.prepend(row.querySelector('[data-platform="'+key+'"]')));
  const guide=one('#'+key+'Guide');
  guide.parentElement.prepend(guide);
  Object.keys(platforms).forEach(k=>{one('#'+k+'Guide').open=k===key});
}
const initialPlatform=platformHash()||device;
showPlatform(initialPlatform);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let scene=0, displayed=0, dissolve;
// Keep one opaque frame below the outgoing still. Loading or clicking quickly
// can never expose a blank layer between photographs.
function fadeOut(layer,ms,done){
  if(!layer.animate){done();return null}
  const anim=layer.animate([{opacity:1},{opacity:0}],{
    duration:reduced.matches ? 140 : ms,easing:'cubic-bezier(.42,0,.28,1)'
  });
  anim.onfinish=anim.oncancel=done;
  return anim;
}
async function revealScene(){
  if(dissolve){dissolve.playbackRate=3;return}
  const next=scene;
  if(displayed===next)return;
  const incoming=skies[next],pic=incoming.querySelector('img')||incoming;
  try{await pic.decode()}catch{
    if(!pic.naturalWidth){if(next===scene)changeScene(displayed);return}
  }
  if(next!==scene || displayed===next || dissolve)return;
  const old=skies[displayed];
  displayed=next;
  incoming.classList.add('current');
  old.classList.replace('current','leaving');
  dissolve=fadeOut(old,800,()=>{
    old.classList.remove('leaving');
    dissolve=null;
    if(scene!==displayed)revealScene();
  });
}
const wrap=(n,length)=>(n+length)%length;
function changeScene(i){
  scene=wrap(i,scenes.length);
  revealScene();
  pips.forEach((btn,n)=>btn.setAttribute('aria-pressed',n===scene));
  one('.sceneName').replaceChildren(Object.assign(document.createElement('b'),{textContent:'0'+(scene+1)}),' '+scenes[scene]);
  one('.hero').dataset.slide=scene;
}
all('button[data-slide]').forEach(btn=>btn.onclick=()=>changeScene(scene+Number(btn.dataset.slide)));
pips.forEach((btn,i)=>btn.onclick=()=>changeScene(i));

const score=one('#score'),sound=one('#sound'),movie=one('#movie');
score.volume=.42;
let soundtrack=false;
let noticeTimer;
function notice(message) {
  one('#notice').textContent=message;one('#notice').hidden=false;
  clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>one('#notice').hidden=true,3600);
}
async function syncMusic(){
  const on = soundtrack && !document.hidden && movie.hidden;
  sound.setAttribute('aria-pressed',soundtrack);
  sound.setAttribute('aria-label',soundtrack?'暂停游戏原声':'播放游戏原声');
  one('#soundText').textContent=soundtrack?'播放中':'原声';
  if(!on){score.pause();return}
  try{await score.play()}catch(e){
    if(e.name==='AbortError')return;
    soundtrack=false;syncMusic();notice('再点一次「原声」试试。');
  }
}
sound.onclick=()=>{soundtrack=!soundtrack;syncMusic()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)movie.pause();syncMusic()});

const viewer=one('#viewer'),title=one('#viewerTitle'),note=one('#viewerNote'),lightbox=one('#lightbox');
const choices=all('#selection button'),screen=one('#screen'),photo=one('#lightImage');
let imageIndex=0;
function swapPhoto(target,src){
  if(src===target.getAttribute('src'))return;
  const parent=target.parentElement;
  const cover=parent.querySelector('.fadeStill');
  if(cover)cover.remove();
  let old;
  if(target.complete && target.naturalWidth && target.hasAttribute('src')){
    old=target.cloneNode(false);
    old.removeAttribute('id');
    old.removeAttribute('loading');
    old.alt='';
    old.className='fadeStill';
    target.after(old);
  }
  target.src=src;
  if(old)target.decode().then(()=>{
    if(old.isConnected)fadeOut(old,420,()=>old.remove());
  }).catch(()=>old.remove());
}
function choose(i){
  imageIndex=wrap(i,choices.length);
  choices.forEach((btn,n)=>btn.setAttribute('aria-pressed',n===imageIndex));
  const selected=choices[imageIndex],name=selected.lastChild.textContent.trim();
  swapPhoto(screen,selected.dataset.preview);
  screen.alt=selected.dataset.alt;
  one('#caption').textContent=selected.dataset.copy;
  one('#enlarge').setAttribute('aria-label','放大查看'+name+'实机画面');
  if(!lightbox.hidden){
    title.textContent=name+'　'+(imageIndex+1)+' / '+choices.length;
    swapPhoto(photo,selected.dataset.full);photo.alt=screen.alt;
    note.textContent=selected.dataset.copy;
  }
}
choices.forEach((btn,i)=>btn.onclick=()=>choose(i));choose(0);
one('#enlarge').onclick=()=>{movie.hidden=true;lightbox.hidden=false;choose(imageIndex);viewer.showModal()};
one('#back').onclick=()=>choose(imageIndex-1);
one('#next').onclick=()=>choose(imageIndex+1);
function swipe(target,fn){
  let start=null;
  target.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
  target.addEventListener('touchend',e=>{
    if(!start)return;
    const finger=e.changedTouches[0],dx=finger.clientX-start.clientX,dy=finger.clientY-start.clientY;
    start=null;
    if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*2)fn(dx>0?-1:1);
  },{passive:true});
}
swipe(lightbox,n=>choose(imageIndex+n));
swipe(one('.hero'),n=>changeScene(scene+n));
one('#viewer').addEventListener('close',()=>{
  movie.pause();movie.hidden=true;movie.removeAttribute('src');movie.load();
  lightbox.hidden=true;lightbox.querySelector('.fadeStill')?.remove();photo.removeAttribute('src');syncMusic();
});
all('button[data-film]').forEach(btn=>btn.onclick=()=>{
  const game=btn.dataset.film==='gameplay';
  const file='media/'+btn.dataset.film+'.mp4?v='+(game?'489094c9616b':'5bb11b3dd0c5');
  title.textContent=game?'极光 · 实机演示':'极光 · 序章《任命》';
  note.textContent=game?'v'+version+' 实机演示 · 45 秒':'序章《任命》 · 完整版';
  const link=document.createElement('a');
  link.href=file;link.textContent='单独播放 ↗';link.target='_blank';link.rel='noopener';
  note.append(link);
  lightbox.hidden=true;movie.hidden=false;syncMusic();movie.src=file;
  viewer.showModal();
  movie.play().catch(()=>{if(viewer.open&&!movie.hidden)note.prepend('点 ▶ 播放。 ')});
});
all('dialog').forEach(d=>{
  d.querySelector('.dismiss').onclick=()=>d.close();
  d.addEventListener('click',e=>{
    const r=d.getBoundingClientRect();
    if(e.target===d && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
  });
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&header.classList.contains('open')){navigation(false);menu.focus()}
  if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.ctrlKey||e.metaKey||e.altKey)return;
  const step=e.key==='ArrowLeft'?-1:1;
  if(viewer.open && !lightbox.hidden){choose(imageIndex+step);e.preventDefault()}
  else if(!one('dialog[open]') && e.target.closest('#selection')){choose(imageIndex+step);choices[imageIndex].focus();e.preventDefault()}
  else if(!one('dialog[open]') && one('.hero').getBoundingClientRect().bottom>innerHeight*.55){changeScene(scene+step);e.preventDefault()}
});
const feedback=one('#feedback'),form=one('#response'),copied=one('#copied'),manual=one('#manualCopy');
const contents=one('#responseText'),copy=one('#copyFeedback');
const platform=form.elements.platform;
platform.value=initialPlatform;
window.addEventListener('hashchange',()=>{
  const key=platformHash();
  if(!key)return;
  showPlatform(key);
  if(!contents.value.trim())platform.value=key;
});
all('a[data-platform]').forEach(a=>a.addEventListener('click',()=>{
  if(!contents.value.trim()) platform.value=a.dataset.platform;
}));
function clearCopy(){
  copied.textContent='';manual.hidden=true;
  one('#remaining').textContent=contents.value.length+' / '+contents.maxLength;
}
clearCopy();
all('button[data-feedback]').forEach(btn=>btn.onclick=()=>{
  navigation(false);feedback.showModal();
});
form.addEventListener('input',clearCopy);
function feedbackData(){
  clearCopy();
  const area=form.elements.area.value,kind=form.elements.kind.value,message=contents.value.trim();
  if(!message){
    copied.textContent='先写几句话吧。';contents.focus();
    return null;
  }
  const summary=Array.from(message.split(/\r?\n/)[0]).slice(0,36).join('').trim();
  const system=platforms[platform.value];
  const title='【'+(platform.value==='windows'?'':system.name+' · ')+area+' · '+kind+'】'+summary;
  const body='《极光》官网试玩版 v'+system.version+' · '+system.name+'\n'+area+' · '+kind+'\n\n'+message;
  return {title,body};
}
copy.onclick=async()=>{
  const data=feedbackData();if(!data)return;
  try{
    await navigator.clipboard.writeText(data.body);
    copied.textContent='留言已复制。';
  }catch{
    manual.value=data.body;manual.hidden=false;manual.focus();manual.select();
    copied.textContent='复制下方选中的文字。';
  }
};
form.onsubmit=e=>{
  e.preventDefault();
  const data=feedbackData();if(!data)return;
  const url=new URL(form.action);
  url.searchParams.set('title',data.title);
  url.searchParams.set('body',data.body);
  const link=document.createElement('a');
  link.href=url.href;link.textContent='重新打开';
  link.target='_blank';link.rel='noopener noreferrer';
  copied.append('在 GitHub 点「提交」就发好了。 ',link);
  link.click();
};


// Share the stable public URL, never a visitor's local path or query string.
const shareBox=one('#share'), shareInput=one('#shareLink');
const shareStatus=one('#share .shareStatus'), deviceShare=one('#deviceShare');
const shareURL=one('link[rel=canonical]').href;
deviceShare.hidden=typeof navigator.share!=='function';
all('[data-share]').forEach(b=>b.addEventListener('click',()=>{
  shareInput.value=shareURL;
  shareStatus.textContent='';
  shareBox.showModal();
}));
shareInput.addEventListener('click',()=>shareInput.select());
one('#copyLink').addEventListener('click',async()=>{
  try{
    await navigator.clipboard.writeText(shareURL);
    shareStatus.textContent='官网链接已复制';
  }catch{
    shareInput.focus();shareInput.select();
    shareStatus.textContent='链接已选中，手动复制即可。';
  }
});
deviceShare.addEventListener('click',async()=>{
  try{await navigator.share({title:'极光 · 赤砂初醒',url:shareURL})}
  catch(e){if(e.name!=='AbortError')shareStatus.textContent='分享没打开，试试「复制链接」。'}
});
