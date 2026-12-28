// Animate the selected cover between its card and the project viewer.
export function createProjectMotion(dialog) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let source = null, busy = false;
  function transition(card, reverse, complete) {
    const cover = card?.querySelector('.cover-picture, .cover-placeholder');
    const rect = cover?.getBoundingClientRect();
    if (reduced.matches || !rect?.width || !rect.height || !cover.animate ||
        rect.bottom <= 0 || rect.top >= innerHeight) {
      complete(); return;
    }
    const width = Math.min(640, innerWidth * .82, innerHeight * .76 * .8);
    const height = width / .8;
    const target = {left:(innerWidth-width)/2, top:(innerHeight-height)/2, width, height};
    const layer = document.createElement('div');
    layer.className = 'project-transition';
    layer.setAttribute('aria-hidden','true');
    const tile = document.createElement('div');
    tile.className = 'project-transition-cover';
    const clone = cover.cloneNode(true);
    const img = clone.querySelector('img');
    if (img) {img.loading = 'eager'; img.alt = '';}
    tile.append(clone); layer.append(tile); document.body.append(layer);
    const transform = (from,to) => `translate(${to.left-from.left}px,${to.top-from.top}px) scale(${to.width/from.width},${to.height/from.height})`;
    Object.assign(tile.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
    const endTransform = transform(rect,target);
    const duration = reverse ? 360 : 480;
    const timing = {duration,easing:'cubic-bezier(.22,.75,.22,1)',fill:'both'};
    const tileAnimation = tile.animate(reverse
      ? [{transform:endTransform,borderRadius:'10px'},{transform:'none',borderRadius:'22px'}]
      : [{transform:'none',borderRadius:'22px'},{transform:endTransform,borderRadius:'10px'}],timing);
    layer.animate(reverse ? [{opacity:1},{opacity:0}] : [{opacity:0},{opacity:1}],timing);
    const finish = () => {layer.remove(); complete();};
    tileAnimation.finished.then(finish,finish);
  }
  function open(card, show) {
    if (busy || dialog.open) return;
    source = card; busy = true;
    const grid = card.closest('.project-grid');
    grid?.classList.add('is-opening');
    card.closest('.project-slot')?.classList.add('is-selected');
    transition(card,false,() => {
      grid?.classList.remove('is-opening');
      card.closest('.project-slot')?.classList.remove('is-selected');
      busy = false; show();
    });
  }
  function close() {
    if (busy || !dialog.open) return;
    busy = true;
    const card = source;
    dialog.close();
    const grid = card?.closest('.project-grid');
    grid?.classList.add('is-opening');
    card?.closest('.project-slot')?.classList.add('is-selected');
    transition(card,true,() => {
      grid?.classList.remove('is-opening');
      card?.closest('.project-slot')?.classList.remove('is-selected');
      busy = false;
      card?.focus({preventScroll:true});
    });
  }
  dialog.addEventListener('cancel',e => {e.preventDefault(); close();});
  return {open,close};
}
