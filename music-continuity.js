// Preserve the listening position when a full page navigation is necessary.
export function createMusicContinuity(audio) {
  const key = 'portfolio-background-music';
  let leaving = false, lastSave = 0;
  const read = () => {
    try {return JSON.parse(sessionStorage.getItem(key) || 'null');} catch {return null;}
  };
  function save() {
    if (leaving) return;
    try {
      if (audio.paused || !audio.getAttribute('src')) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({
        src:audio.src, time:audio.currentTime || 0, savedAt:Date.now()
      }));
    } catch {}
  }
  audio.addEventListener('play',save);
  audio.addEventListener('pause',save);
  audio.addEventListener('timeupdate',()=>{
    if (Date.now()-lastSave > 1000) {lastSave=Date.now();save();}
  });
  window.addEventListener('pagehide',()=>{save();leaving=true;});
  window.addEventListener('pageshow',()=>{leaving=false;});
  async function restore(src) {
    const state=read();
    if (!src || !state || state.src !== new URL(src,location.href).href) return false;
    audio.src=src;
    const seek=()=>{
      const elapsed=Math.max(0,(Date.now()-state.savedAt)/1000);
      if (Number.isFinite(audio.duration) && audio.duration>0) audio.currentTime=(state.time+elapsed)%audio.duration;
    };
    if (audio.readyState>=1) seek();
    else audio.addEventListener('loadedmetadata',seek,{once:true});
    try {await audio.play();return true;} catch {return false;}
  }
  return {restore};
}
