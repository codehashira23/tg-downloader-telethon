// Env-gated PostHog download-click analytics. No key => no-op, no network.
// Set VITE_POSTHOG_KEY (and optionally VITE_POSTHOG_HOST) in Vercel env.
let loaded=false;
export function captureDownload(platform:string){
  const key=import.meta.env.VITE_POSTHOG_KEY as string|undefined;
  if(!key) return;
  const host=(import.meta.env.VITE_POSTHOG_HOST as string|undefined)||'https://us.i.posthog.com';
  // Lightweight capture API instead of posthog-js bundle weight on landing.
  try{fetch(`${host}/capture/`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({api_key:key,event:'download_click',distinct_id:'landing-anonymous',properties:{platform}}),keepalive:true}).catch(()=>{});}catch{}
  loaded=true; void loaded;
}
