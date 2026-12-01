// 수파베이스: 로그인, 클라우드 세이브, 명예의 전당.
// config.js 가 비어 있으면 아무것도 하지 않는다 (게임은 브라우저 저장만으로 동작).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

let client = null;
let user = null;
let ready = null;
const listeners = new Set();

export const cloudEnabled = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);
export const currentUser = () => user;
export const onAuth = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function initCloud() {
  if (!cloudEnabled()) return Promise.resolve(null);
  if (ready) return ready;
  ready = (async () => {
    try {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
      client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
      });
      const { data } = await client.auth.getSession();
      user = data.session ? data.session.user : null;
      client.auth.onAuthStateChange((_e, session) => {
        user = session ? session.user : null;
        listeners.forEach((fn) => fn(user));
      });
      // 로그인 후 주소에 남은 ?code= 정리
      if (location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash);
      return user;
    } catch (e) {
      console.warn('[cloud] 연결 실패', e);
      client = null;
      return null;
    }
  })();
  return ready;
}

const redirect = () => location.origin + location.pathname;

export async function signInEmail(email) {
  await initCloud();
  if (!client) return { error: { message: '서버에 연결할 수 없습니다' } };
  return client.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect() } });
}
export async function signInGoogle() {
  await initCloud();
  if (!client) return { error: { message: '서버에 연결할 수 없습니다' } };
  return client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirect() } });
}
export async function signOut() {
  if (client) await client.auth.signOut();
  user = null;
}

// ───── 클라우드 세이브 ─────
let pending = null;
let timer = null;
let lastPush = 0;
let syncState = 'idle'; // idle | saving | saved | error
const syncListeners = new Set();
export const onSync = (fn) => { syncListeners.add(fn); return () => syncListeners.delete(fn); };
export const syncStatus = () => syncState;
const setSync = (st) => { syncState = st; syncListeners.forEach((fn) => fn(st)); };

// 자주 부르면 모아서 20초에 한 번 올린다
export function queueSave(json, meta) {
  if (!client || !user) return;
  pending = { json, meta };
  const wait = Math.max(0, 20000 - (Date.now() - lastPush));
  clearTimeout(timer);
  timer = setTimeout(flushSave, wait);
}
export async function flushSave() {
  if (!client || !user || !pending) return;
  const { json, meta } = pending;
  pending = null;
  lastPush = Date.now();
  setSync('saving');
  const { error } = await client.from('saves').upsert({
    user_id: user.id, data: json, name: meta.name, age: meta.age, game_date: meta.date, updated_at: new Date().toISOString(),
  });
  setSync(error ? 'error' : 'saved');
  if (error) console.warn('[cloud] 저장 실패', error.message);
}
export async function pullSave() {
  await initCloud();
  if (!client || !user) return null;
  const { data, error } = await client.from('saves').select('data, name, age, game_date, updated_at').eq('user_id', user.id).maybeSingle();
  if (error) { console.warn('[cloud] 불러오기 실패', error.message); return null; }
  return data;
}
export async function deleteSave() {
  if (!client || !user) return;
  clearTimeout(timer);
  pending = null;
  await client.from('saves').delete().eq('user_id', user.id);
}

// ───── 명예의 전당 ─────
export const HALL_SORTS = {
  max_salary: '최고 연봉',
  net_worth: '순자산',
  max_valuation: '기업가치',
  commits: '커밋',
  created_at: '최근 등록',
};

export async function submitHall(r) {
  await initCloud();
  if (!client) return { error: { message: '서버에 연결할 수 없습니다' } };
  // 서버는 상한 없이 음수만 막는다(hof_ranges). 숫자가 깨지는 경우(무한대·NaN·안전한 정수 범위 밖)만 막는다
  const M = Number.MAX_SAFE_INTEGER;
  const fit = (v, lo) => Math.min(M, Math.max(lo, Math.round(Number.isFinite(+v) ? +v : v > 0 ? M : 0)));
  const row = {
    name: String(r.name).slice(0, 20),
    origin: r.origin, field: r.field, ending: r.ending, ending_name: r.endingName, title: r.title,
    max_salary: fit(r.maxSalary, 0), net_worth: fit(r.netWorth, -M), commits: Math.min(2147483647, fit(r.commits, 0)),
    end_age: r.age, max_valuation: fit(Math.max(0, ...(r.startups || []).map((x) => x.maxValuation || 0)), 0),
    result: r,
  };
  if (user) row.user_id = user.id;
  const { data, error } = await client.from('hall_of_fame').insert(row).select('id').single();
  if (error) return { error };
  // 최고 연봉 기준 순위
  const { count } = await client.from('hall_of_fame').select('id', { count: 'exact', head: true }).gt('max_salary', row.max_salary);
  return { id: data.id, rank: (count || 0) + 1 };
}

export async function fetchHall(sort = 'max_salary', limit = 50) {
  await initCloud();
  if (!client) return { error: { message: '서버에 연결할 수 없습니다' } };
  const { data, error } = await client.from('hall_of_fame')
    .select('id, name, origin, field, ending_name, title, max_salary, net_worth, commits, end_age, max_valuation, created_at, result')
    .order(sort, { ascending: false }).limit(limit);
  return { data: data || [], error };
}
