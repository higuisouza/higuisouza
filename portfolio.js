'use strict';
const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const theme = $('#theme');
const darkSystem = matchMedia('(prefers-color-scheme: dark)');
const currentTheme = () => root.dataset.theme || (darkSystem.matches ? 'dark' : 'light');

function syncTheme(){
  const dark = currentTheme()==='dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  theme.title = label;
  theme.setAttribute('aria-label',label);
  theme.querySelector('use').setAttribute('href',dark ? '#sun' : '#moon');
  $('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
}
theme.hidden=false;
syncTheme();
darkSystem.addEventListener('change',syncTheme);
theme.addEventListener('click',()=>{
  const next = currentTheme()==='dark' ? 'light' : 'dark';
  if((next==='dark')===darkSystem.matches) delete root.dataset.theme;
  else root.dataset.theme=next;
  try{
    if(root.dataset.theme) localStorage.setItem('gmds-theme',next);
    else localStorage.removeItem('gmds-theme');
  }catch{}
  syncTheme();
});

// All three section ornaments share one image. Fetch it just before the first one comes into view.
if(root.classList.contains('defer-art')){
  const art=new IntersectionObserver(entries=>{
    if(!entries.some(entry=>entry.isIntersecting))return;
    root.classList.remove('defer-art');
    art.disconnect();
  },{rootMargin:'160px 0px'});
  document.querySelectorAll('.etch').forEach(el=>art.observe(el));
}

// Keep the header available for keyboard navigation and direct section links.
const header=$('header');
const links=Array.from(header.querySelectorAll('nav a'));
const sections=links.map(link=>document.getElementById(link.hash.slice(1)));
let lastY=window.scrollY;
let anchorScroll=Boolean(location.hash);
function setCurrent(){
  const atBottom=window.scrollY+innerHeight>=root.scrollHeight-3;
  const threshold=Math.max(header.offsetHeight+30, Math.min(innerHeight*.32,240));
  let active=-1;
  sections.forEach((section,index)=>{
    if(section.getBoundingClientRect().top<=threshold) active=index;
  });
  if(atBottom) active=sections.length-1;
  links.forEach((link,index)=>{
    if(active===index)link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
function measureHeader(){
  root.style.setProperty('--header-height',header.offsetHeight+'px');
  setCurrent();
}
measureHeader();
new ResizeObserver(measureHeader).observe(header);
window.addEventListener('resize',setCurrent);
function keepHeader(){
  header.classList.remove('away');
  anchorScroll=true;
}
// Native smooth scrolling can span many frames. Resume hiding only when the
// visitor starts moving through the page again.
function manualScroll(){
  if(!anchorScroll)return;
  anchorScroll=false;
  lastY=Math.max(0,window.scrollY);
}
for(const event of ['wheel','touchmove','pointerdown']){
  window.addEventListener(event,manualScroll,{passive:true});
}
window.addEventListener('keydown',event=>{
  if(['ArrowDown','ArrowUp','PageUp','PageDown',' ','Home','End'].includes(event.key))manualScroll();
});
let pending=false;
window.addEventListener('scroll',()=>{
  if(pending)return;
  pending=true;
  requestAnimationFrame(()=>{
    pending=false;
    const y=Math.max(0,window.scrollY);
    if(y<=header.offsetHeight || anchorScroll || y<lastY-5){
      header.classList.remove('away');
      lastY=y;
    }else if(y>lastY+10){
      header.classList.add('away');
      lastY=y;
    }
    setCurrent();
  });
},{passive:true});
header.addEventListener('focusin',()=>header.classList.remove('away'));
function revealProject(hash){
  const target=document.getElementById(hash.slice(1));
  if(target?.classList.contains('case'))target.open=true;
}
document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');
  if(!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)return;
  revealProject(link.hash);
  keepHeader();
});
window.addEventListener('hashchange',()=>{keepHeader();revealProject(location.hash);setCurrent()});
revealProject(location.hash);
// Preserve independent disclosures and point the URL at the most recently opened project.
const openProjects=new Set();
document.addEventListener('toggle',event=>{
  const panel=event.target;
  if(panel.tagName!=='DETAILS')return;
  setCurrent();
  if(!panel.classList.contains('case'))return;
  openProjects.delete(panel);
  if(panel.open)openProjects.add(panel);
  else if(location.hash!=='#'+panel.id)return;
  const latest=Array.from(openProjects).at(-1);
  const hash='#'+(latest?.id || 'work');
  if(location.hash!==hash)history.replaceState(history.state,'',hash);
},true);

for(const share of document.querySelectorAll('.share')){
  const panel=share.closest('details');
  const button=share.querySelector('button');
  const label=button.querySelector('span');
  const input=share.querySelector('input');
  const company=panel.querySelector('.company').textContent;
  const url=new URL(location.pathname,location.origin);
  url.hash=panel.id;
  input.value=url.href;
  share.hidden=false;
  let timer;
  function reset(){
    clearTimeout(timer);
    label.textContent='Copy link';
    input.hidden=true;
  }
  panel.addEventListener('toggle',reset);
  input.addEventListener('focus',()=>input.select());
  button.addEventListener('click',async()=>{
    reset();
    try{
      await navigator.clipboard.writeText(url.href);
      label.textContent='Copied';
      $('#notice').textContent=company+' link copied.';
      timer=setTimeout(reset,2400);
    }catch{
      input.hidden=false;
      input.focus();
      input.select();
      $('#notice').textContent='Link selected. Use your device’s copy command.';
    }
  });
}

// Keep the email usable even when the browser doesn't allow clipboard access.
const copy=$('#copy');
const copyLabel=copy.querySelector('span');
let copyTimer;
copy.hidden=false;
copy.addEventListener('click',async()=>{
  clearTimeout(copyTimer);
  const address=$('.email a');
  try{
    await navigator.clipboard.writeText(address.textContent);
    copy.classList.add('done');
    copyLabel.textContent='Copied';
    $('#notice').textContent='Email address copied';
  }catch{
    const range=document.createRange();
    range.selectNodeContents(address);
    const selection=getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copyLabel.textContent='Email selected';
    $('#notice').textContent='Email address selected. Use your device’s copy command.';
  }
  copyTimer=setTimeout(()=>{
    copy.classList.remove('done');
    copyLabel.textContent='Copy email';
    $('#notice').textContent='';
  },2400);
});
