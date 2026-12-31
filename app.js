import {createMusicContinuity} from './music-continuity.js?v=1';
import {mountResumeView} from './resume-view.js?v=resume-sides-1';
import {mountHeroWarp,bindTouchFollow} from './hero-warp.js?v=touch-1';
import {mountArtworkCursor} from './cursor.js?v=bird-strike-2';
import {createProjectMotion} from './project-motion.js?v=1';
import {loadContent,isLocalSite} from './content-store.js?v=cover-3';
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy = value => structuredClone(value);
const mobileImages = matchMedia('(max-width: 767px)');
const deviceImage = (desktop, mobile) => mobileImages.matches && mobile ? mobile : desktop;
const defaults = {
  title: 'Portfolio', useArtwork: true, lettering: './assets/hero-lettering.png',
  flower: './assets/hero-flower.png', sound: './assets/flower-background.mp3', soundEnabled: true, soundRevision: 2,
  email: '2322846251@qq.com', resumeImage: '', about: '这里是我的个人作品集。欢迎浏览我的设计作品，也欢迎通过邮箱与我联系。',
  projects: [
    {id:'sample-flower', title:'花朵角色插画', category:'插画', summary:'一组充满活力的花朵角色视觉探索。', image:'./assets/flower.jpg', published:true},
    {id:'sample-type', title:'手绘字形探索', category:'字体设计', summary:'通过色彩与纸张质感探索手绘字形。', image:'./assets/portfolio-lettering.jpg', published:true}
  ]
};
let data = copy(defaults), category = '全部';
const isPreview = new URLSearchParams(location.search).get('preview') === '1';
let toastTimer, letteringCleanup = () => {}, flowerCleanup = () => {};
const audio = $('#hum');
const musicContinuity = createMusicContinuity(audio);
mountResumeView();

function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 2600);
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
mountArtworkCursor();
const projectMotion = createProjectMotion($('#project-dialog'));
// Mouse, touch and pen share the same viewport coordinates.
let eyeFrame = 0, eyePointer = null, eyeInput = '', touchActive = false;
let eyeReleaseTimer;
function scheduleEyes() {
  if (!eyeFrame) eyeFrame = requestAnimationFrame(updateEyes);
}
function setEyes(x,y,input) {
  clearTimeout(eyeReleaseTimer);
  eyePointer = {x,y};
  eyeInput = input;
  scheduleEyes();
}
function resetEyes() {
  clearTimeout(eyeReleaseTimer);
  eyePointer = null;
  eyeInput = '';
  scheduleEyes();
}
function releaseTouchEyes() {
  touchActive = false;
  // Keep the last tap visible briefly before returning to the centre.
  clearTimeout(eyeReleaseTimer);
  eyeReleaseTimer = setTimeout(resetEyes, 1000);
}
function updateEyes() {
  eyeFrame = 0;
  $$('.pupil').forEach(p => {
    p.parentElement.parentElement.classList.toggle('is-touch-tracking', eyeInput === 'touch' || eyeInput === 'pen');
    if (!eyePointer || (reduced.matches && eyeInput === 'mouse')) {
      p.style.transform = ''; return;
    }
    const r = p.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dx = eyePointer.x - (r.left + r.width/2);
    const dy = eyePointer.y - (r.top + r.height/2);
    const length = Math.hypot(dx,dy) || 1;
    const limit = p.closest('.flower-eyes') ? .30 : (reduced.matches ? .22 : .33);
    const distance = Math.min(r.width*limit, length*.22);
    p.style.transform = `translate(${dx/length*distance}px,${dy/length*distance}px)`;
  });
}
function followEyePointer(e) {
  if (e.pointerType === 'touch') {
    if (!touchActive) setEyes(e.clientX,e.clientY,'touch');
    return;
  }
  if (e.pointerType === 'pen' && !touchActive) {
    setEyes(e.clientX,e.clientY,'pen');
  } else if (e.pointerType === 'mouse' && !reduced.matches) {
    setEyes(e.clientX,e.clientY,'mouse');
  }
}
document.addEventListener('pointermove', followEyePointer, {passive:true});
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') setEyes(e.clientX,e.clientY,'touch');
  else followEyePointer(e);
}, {passive:true});
document.addEventListener('pointerup', e => {
  if (e.pointerType === 'touch' && !touchActive) releaseTouchEyes();
}, {passive:true});
document.addEventListener('pointercancel', e => {
  if (e.pointerType === 'touch' && !touchActive) releaseTouchEyes();
}, {passive:true});
bindTouchFollow(document, (x,y) => {
  touchActive = true;
  setEyes(x,y,'touch');
}, () => {
  releaseTouchEyes();
});
document.documentElement.addEventListener('pointerleave', e => {
  if (e.pointerType === 'mouse' || e.pointerType === 'pen') resetEyes();
});
window.addEventListener('blur', () => {
  touchActive = false;
  resetEyes();
});
window.addEventListener('scroll', () => {
  if (eyePointer) scheduleEyes();
}, {passive:true});

function actionMarkup() {
  const eyes = '<span class="eyes" aria-hidden="true"><i class="eye"><i class="pupil"></i></i><i class="eye"><i class="pupil"></i></i></span>';
  const resume = `<a class="pill resume-control" href="#resume">我的简历${eyes}</a>`;
  return resume + `<button type="button" class="pill email-pill" data-email aria-label="复制邮箱 ${escapeHTML(data.email)}"><span class="email-label">Copy email</span><span class="email-address" aria-hidden="true">${escapeHTML(data.email || '尚未设置邮箱')}</span></button>`;
}
function bindActions(root) {
  root.querySelectorAll('[data-email]').forEach(b => {
    b.addEventListener('pointerleave', e => {if (e.pointerType === 'mouse' && finePointer.matches) b.classList.remove('is-revealed');});
    b.addEventListener('blur', () => b.classList.remove('is-revealed'));
    b.onclick = async e => {
      // Touch users can reveal the address first, then tap again to copy.
      if (matchMedia('(hover: none)').matches && !b.classList.contains('is-revealed')) {
        b.classList.add('is-revealed'); return;
      }
      if (!data.email) {toast('请先设置邮箱'); return;}
      try {
        if (!navigator.clipboard) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(data.email);
        toast('邮箱已复制');
      } catch {
        b.classList.add('is-revealed');
        toast('无法自动复制，请选择邮箱手动复制');
      }
    };
  });
}
document.addEventListener('pointerdown', e => {
  if (!(e.target instanceof Element) || e.target.closest('.email-pill')) return;
  $$('.email-pill.is-revealed').forEach(b => b.classList.remove('is-revealed'));
}, {passive:true});
function setupLettering() {
  letteringCleanup();
  const holder = $('#lettering'); holder.replaceChildren();
  if (!data.useArtwork) {
    const h = document.createElement('h1'); h.setAttribute('aria-label',data.title);
    for (const c of data.title) {
      const span = document.createElement('span');
      span.textContent = c === ' ' ? '\u00a0' : c;
      span.setAttribute('aria-hidden','true'); h.append(span);
    }
    holder.append(h);
    const spans = [...h.children];
    const follow = (x,y) => {
      if (reduced.matches) return;
      spans.forEach(s => {
        const r = s.getBoundingClientRect(), d = Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2);
        s.style.transform = `scaleY(${1 + .24*Math.max(0,1-d/140)})`;
      });
    };
    const move = e => {if (finePointer.matches && e.pointerType === 'mouse') follow(e.clientX,e.clientY);};
    const leave = () => spans.forEach(s => s.style.transform = '');
    const stopTouch = bindTouchFollow(h,follow,leave);
    const scroll = () => {
      const r=holder.closest('.hero').getBoundingClientRect();
      const progress=Math.max(0,Math.min(1,-r.top/Math.max(1,r.height*.9)));
      h.style.transform= reduced.matches ? '' : `scaleY(${1+.45*Math.sin(Math.PI*progress)})`;
    };
    h.style.transformOrigin='center bottom';
    spans.forEach(s => s.style.transition = 'transform 160ms ease-out');
    h.addEventListener('pointermove',move); h.addEventListener('pointerleave',leave);
    window.addEventListener('scroll',scroll,{passive:true}); scroll();
    letteringCleanup = () => {
      stopTouch();
      h.removeEventListener('pointermove',move); h.removeEventListener('pointerleave',leave);
      window.removeEventListener('scroll',scroll);
    };
    return;
  }
  const h = document.createElement('h1'); h.className = 'sr-only'; h.textContent = data.title;
  const fallback = document.createElement('img');
  const letteringSource = deviceImage(data.lettering, data.letteringMobile);
  fallback.className = 'letter-image'; fallback.alt = ''; fallback.src = letteringSource;
  holder.append(h, fallback);
  const img = new Image();
  let disposed = false, unmount = () => {};
  img.onload = () => {
    if (!disposed) unmount = mountHeroWarp(holder,img,fallback,reduced,finePointer);
  };
  img.onerror = () => toast('文字图片无法加载，请在编辑中替换');
  img.src = letteringSource;
  letteringCleanup = () => {disposed=true; unmount();};
}

// The flower controls a looping background track. Navigation leaves playback alone.
let currentSound = '';
audio.loop = true;
function updateSoundControl() {
  const playing = !audio.paused;
  $('#flower').classList.toggle('playing', playing);
  $('#flower').setAttribute('aria-pressed', String(playing));
  $('#flower').setAttribute('aria-label', playing ? '暂停背景音乐' : '播放背景音乐');
  $('#sound-hint').textContent = playing ? '♫ 播放中 · 点击暂停' : '♫ 点击播放';
  $('#detail-music-toggle').textContent = playing ? '暂停背景音乐' : '播放背景音乐';
}
function configureSound() {
  const next = data.soundEnabled ? (data.sound || '') : '';
  $('#flower').disabled = !next;
  $('#detail-music-toggle').hidden = !next;
  if (next === currentSound) return;
  const wasPlaying = !audio.paused;
  const firstSource = !currentSound;
  currentSound = next;
  audio.pause();
  audio.removeAttribute('src');
  // The track is requested only after the visitor presses the flower.
  if (wasPlaying && next) audio.src = next;
  updateSoundControl();
  if (wasPlaying && next) audio.play().catch(() => toast('请点击花朵继续播放'));
  else if (firstSource && next) musicContinuity.restore(next);
}
$('#flower').addEventListener('click', async () => {
  if (!currentSound) return;
  if (!audio.paused) {audio.pause(); return;}
  if (!audio.getAttribute('src')) audio.src = currentSound;
  try {await audio.play();}
  catch {toast('音频无法播放，请检查音效设置');}
});
$('#detail-music-toggle').onclick = () => $('#flower').click();
audio.addEventListener('play', updateSoundControl);
audio.addEventListener('pause', updateSoundControl);
audio.addEventListener('error', () => {
  if (currentSound) toast('音频加载失败，请在编辑页面替换');
});

function renderProjects() {
  const projects = data.projects.filter(p => p.published);
  const categories = ['全部', ...new Set(projects.map(p => p.category).filter(Boolean))];
  if (!categories.includes(category)) category = '全部';
  $('#work-count').textContent = `${projects.length} 个项目`;
  $('#filters').innerHTML = categories.map(c => `<button type="button" aria-pressed="${c === category}" data-category="${escapeHTML(c)}">${escapeHTML(c)}</button>`).join('');
  $$('#filters button').forEach(b => b.onclick = () => {category = b.dataset.category; renderProjects();});
  const visible = projects.filter(p => category === '全部' || p.category === category);
  $('#projects').innerHTML = visible.length ? visible.map(p => {
    const cover = p.coverImage ?? p.image;
    const image = cover ? `<picture class="cover-picture">${p.coverMobile ? `<source media="(max-width: 767px)" srcset="${escapeHTML(p.coverMobile)}">` : ''}<img class="project-cover" src="${escapeHTML(cover)}" alt="" loading="lazy" decoding="async"></picture>` : '<span class="cover-placeholder" aria-hidden="true">✳</span>';
    return `<div class="project-slot"><button type="button" class="project-card" data-id="${escapeHTML(p.id)}"><span class="card-inner">${image}<span class="card-info"><small>${escapeHTML(p.category)}</small><strong>${escapeHTML(p.title)}</strong><span class="card-view">查看项目 ↗</span></span></span></button></div>`;
  }).join('') : '<p>暂无作品。</p>';
  $$('.project-card').forEach(b => {
    b.onclick = e => {
      const p = projects.find(p => p.id === b.dataset.id);
      if (!p) return;
      const detail = p.detailImage ?? p.image;
      const variants = p.detailVariants;
      const pieces = Array.isArray(variants?.desktop) ? variants.desktop : [];
      const detailMarkup = pieces.length ? pieces.map((piece, i) => {
        const mobile = variants.mobile?.[i];
        const source = mobile ? `<source media="(max-width: 767px)" srcset="${escapeHTML(mobile.src)}" width="${Number(mobile.width)}" height="${Number(mobile.height)}">` : '';
        return `<picture class="detail-piece">${source}<img class="detail-image" src="${escapeHTML(piece.src)}" width="${Number(piece.width)}" height="${Number(piece.height)}" loading="${i ? 'lazy' : 'eager'}" decoding="async" alt="${escapeHTML(p.title)}详情第 ${i + 1} 段"></picture>`;
      }).join('') : detail ? `<img class="detail-image" src="${escapeHTML(detail)}" alt="${escapeHTML(p.title)}完整作品详情图" decoding="async">` : '';
      const videoMarkup = Array.isArray(p.videos) ? `<div class="editing-video-list">${p.videos.map(video => `<video class="editing-video-player" controls playsinline preload="metadata"><source src="${escapeHTML(video.src)}">抱歉，当前浏览器无法播放此视频。</video>`).join('')}</div>` : '';
      $('#project-detail').innerHTML = Array.isArray(p.videos) ? videoMarkup : `<header class="detail-heading">
        <p class="eyebrow">${escapeHTML(p.category)}</p>
        <h2 id="detail-title">${escapeHTML(p.title)}</h2>
        <p class="detail-summary">${escapeHTML(p.summary)}</p>
      </header>
      ${detailMarkup}`;
      const dialog=$('#project-dialog');
      if (Array.isArray(p.videos)) dialog.setAttribute('aria-label', p.title);
      else dialog.removeAttribute('aria-label');
      projectMotion.open(b, () => {
        dialog.showModal();
        dialog.scrollTop=0;
        $('#close-detail').focus({preventScroll:true});
      });
    };
  });
}
$('#close-detail').onclick = () => projectMotion.close();
function renderSite() {
  document.title = data.title + ' · 个人作品集';
  setupLettering();
  $('#hero-actions').innerHTML = actionMarkup(); bindActions($('#hero-actions'));
  $('#contact-actions').innerHTML = actionMarkup(); bindActions($('#contact-actions'));
  flowerCleanup();
  const flowerImage = $('#flower-image');
  const flowerSrc = new Image();
  let flowerDisposed = false, unmountFlower = () => {};
  flowerSrc.onload = () => {
    if (!flowerDisposed) unmountFlower = mountHeroWarp($('#flower'),flowerSrc,flowerImage,reduced,finePointer,{noHover:true});
  };
  const flowerSource = deviceImage(data.flower, data.flowerMobile);
  flowerImage.src = flowerSource;
  flowerSrc.src = flowerSource;
  flowerCleanup = () => {flowerDisposed = true; unmountFlower();};
  configureSound();
  $('#about-copy').textContent = data.about;
  renderProjects();
}
$('#menu-toggle').onclick = () => {
  const open = $('#menu-toggle').getAttribute('aria-expanded') !== 'true';
  $('#menu-toggle').setAttribute('aria-expanded', String(open)); $('#nav-links').classList.toggle('open',open);
};
$$('#nav-links a').forEach(a => a.onclick = () => {
  $('#menu-toggle').setAttribute('aria-expanded','false'); $('#nav-links').classList.remove('open');
});
async function init() {
  try { data = {...copy(defaults), ...await loadContent(isPreview || isLocalSite)}; }
  catch { data = copy(defaults); }
  if (isPreview) {
    $('#preview-bar').hidden = false;
    $('#back-editor').onclick = () => {location.href = './.local-editor/index.html';};
  }
  if (isPreview) {
    const link = $('#resume-nav'); if (link) link.href = './resume.html?preview=1';
  }
  renderSite();
}
init();
mobileImages.addEventListener('change', renderSite);

// The interactive controls follow the same passing scroll wave.
{
  let frame=0, last=0, amount=0, target=0;
  const actions=$('#hero-actions');
  function animate(time) {
    frame=0;
    const dt=last ? Math.min(50,time-last) : 16;
    last=time;
    amount+=(target-amount)*(1-Math.exp(-dt/85));
    if (Math.abs(amount-target)<.0005) amount=target;
    actions.style.setProperty('--action-stretch',String(1+amount));
    if (amount!==target) frame=requestAnimationFrame(animate);
    else last=0;
  }
  function update() {
    const hero=$('.hero').getBoundingClientRect(), stage=$('.hero-stage').getBoundingClientRect();
    const control=actions.getBoundingClientRect();
    const p=Math.max(0,Math.min(1,-hero.top/Math.max(1,hero.height*.9)));
    const y=(control.top-stage.top+control.height/2)/Math.max(1,stage.height);
    const delta=(y-(-.38+1.76*p))/.36;
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    target=reduced.matches ? 0 : .12*Math.exp(-delta*delta)*smooth(p/.12)*(1-smooth((p-.88)/.12));
    if (!frame) frame=requestAnimationFrame(animate);
  }
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update);
  reduced.addEventListener('change',update);
  update();
}
