// Keep the home document and its audio alive while the resume is open.
export function mountResumeView() {
  const dialog=document.createElement('dialog');
  dialog.id='resume-view';
  dialog.setAttribute('aria-label','我的简历');
  const frame=document.createElement('iframe');
  frame.title='我的简历';
  dialog.append(frame);
  document.body.append(dialog);
  let returnURL='', pendingHash='';
  function display(url,push) {
    if (dialog.open) return;
    if (push) {
      returnURL=location.href;
      history.pushState({portfolioResume:true},'',url);
    }
    const embedded=new URL('./resume.html',location.href);
    embedded.searchParams.set('embedded','1');
    embedded.searchParams.set('v','resume-sides-1');
    if (new URL(url,location.href).searchParams.get('preview')==='1') embedded.searchParams.set('preview','1');
    frame.src=embedded.href;
    dialog.showModal();
  }
  function dismiss() {
    if (dialog.open) dialog.close();
    frame.removeAttribute('src');
  }
  function close(hash='') {
    pendingHash=hash;
    if (history.state?.portfolioResume) history.back();
    else {dismiss(); if (returnURL) location.href=returnURL+hash;}
  }
  document.addEventListener('click',e=>{
    const a=e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (!a || e.defaultPrevented || e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute('download')) return;
    const url=new URL(a.href,location.href);
    if (url.origin!==location.origin || !url.pathname.endsWith('/resume.html')) return;
    e.preventDefault();display(url.href,true);
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  window.addEventListener('message',e=>{
    if (e.origin!==location.origin || e.source!==frame.contentWindow || e.data?.type!=='portfolio-resume-close') return;
    const hash=typeof e.data.hash==='string' && /^#(home|work|about|contact)$/.test(e.data.hash) ? e.data.hash : '';
    close(hash);
  });
  window.addEventListener('popstate',e=>{
    if (e.state?.portfolioResume) display(location.href,false);
    else {
      dismiss();
      if (pendingHash) {
        const hash=pendingHash;pendingHash='';
        history.replaceState(history.state,'',location.pathname+location.search+hash);
        document.querySelector(hash)?.scrollIntoView();
      }
    }
  });
}
