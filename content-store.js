// Shared content for the public site and the local preview.
export const isLocalSite = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
export function readDraft() {
  return new Promise((resolve,reject) => {
    const request=indexedDB.open('illustrated-portfolio',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('settings');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result, read=db.transaction('settings').objectStore('settings').get('portfolio');
      read.onsuccess=()=>{resolve(read.result);db.close();};
      read.onerror=()=>{reject(read.error);db.close();};
    };
  });
}
export async function loadContent(preview=false) {
  if (preview) {
    const draft=await readDraft().catch(()=>null);
    if (draft) return draft;
  }
  const response=await fetch('./portfolio-content.json', {cache:'no-cache'});
  if (!response.ok) throw Error('Content unavailable');
  return response.json();
}
