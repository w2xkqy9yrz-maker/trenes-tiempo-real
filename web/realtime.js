// Fixed set of public Renfe feeds. Keep the existing transport schema.
export const FEED_KEYS = ['cer_positions','ld_positions','cer_updates','ld_updates','alerts'];
const valid = f => !!f?.data?.header && Array.isArray(f.data.entity ?? []);
const timestamp = f => Number(f?.data?.header?.timestamp) || 0;
const rank = f => timestamp(f) || Number(f?.fetchedAt) || 0;
const healthy = f => f?.ok === true && valid(f);

function validateState(payload) {
  if (!payload?.feeds || typeof payload.feeds !== 'object' ||
      !FEED_KEYS.some(k => Object.hasOwn(payload.feeds,k))) throw new Error('Formato de datos incorrecto');
  return payload;
}

export async function loadRealtime({base='',previous={},fetchJson}) {
  let live=null, snapshot=null;
  if (base) {
    try { live=validateState(await fetchJson(base.replace(/\/$/,'')+'/api/state')); }
    catch (e) { console.warn('Servicio directo no disponible:',e.message); }
  }
  if (!live || FEED_KEYS.some(k=>!healthy(live.feeds[k]))) {
    try { snapshot=validateState(await fetchJson('data/realtime.json')); }
    catch(e) { console.warn('Instantánea no disponible:',e.message); }
  }
  const feeds={};
  for (const key of FEED_KEYS) {
    const direct=live?.feeds[key], backup=snapshot?.feeds[key], prior=previous.feeds?.[key];
    if (healthy(direct)) {
      feeds[key]={...direct,transport:'live'};
      continue;
    }
    // Never replace a newer in-memory payload with an older fallback. Failed feeds
    // retain their real source time and remain explicitly unconfirmed.
    const options=[
      ...(valid(backup)?[{...backup,transport:'snapshot'}]:[]),
      ...(valid(prior)?[{...prior,ok:false,transport:'memory'}]:[])
    ].sort((a,b)=>rank(b)-rank(a));
    feeds[key]=options[0] || {ok:false,data:null,transport:'unavailable'};
    if (feeds[key].ok !== true) feeds[key].ok=false;
  }
  if (!Object.values(feeds).some(valid)) throw new Error('Sin fuentes disponibles (Worker e instantánea)');
  const counts={live:0,snapshot:0,memory:0,unavailable:0};
  for (const f of Object.values(feeds)) counts[f.transport]++;
  const fetchedAt=Math.max(0,...Object.values(feeds).map(f=>Number(f.fetchedAt)||0))||null;
  return {feeds,fetchedAt,counts};
}
