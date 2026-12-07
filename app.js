const $=id=>document.getElementById(id);
const workouts=[
["スクワット","お尻・太もも","12回","20回"],["膝つき腕立て伏せ","胸・腕・肩","8回","通常12回"],["ヒップリフト","お尻・体幹","15回","20回"],["バードドッグ","背中・体幹","左右10回","左右15回"],["プランク","お腹全体","20秒","40秒"],["サイドプランク","脇腹","左右15秒","左右30秒"],["デッドバグ","体幹","左右8回","左右12回"],["その場もも上げ","有酸素","40秒","40秒"],["ステップジャック","有酸素","40秒","ジャンプ40秒"],["バックランジ","下半身","左右8回","左右12回"]];
const walk=[["ウォーキング","会話できるペース","20〜30分","20〜30分"],["ストレッチ","全身をゆっくり伸ばす","5分","5分"]];
let client=null,user=null,room=null,profile=null,mode="strength",checked=new Set(),items=[],todayWorkoutId=null;
function msg(id,s){$(id).textContent=s}
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
function show(id){["setup","pair","app"].forEach(x=>$(x).classList.toggle("hidden",x!==id));$("logout").classList.toggle("hidden",!user)}
function readyConfig(){return window.APP_CONFIG&&APP_CONFIG.SUPABASE_URL.startsWith("https://")&&APP_CONFIG.SUPABASE_ANON_KEY.length>20}
async function init(){if(!readyConfig()){show("setup");msg("authmsg","まず config.js にSupabaseのURLとanon keyを設定してください。");$("signup").disabled=$("login").disabled=true;return}
if(!window.supabase){msg("authmsg","通信ライブラリを読み込めません。ネット接続を確認してください。");show("setup");return}
client=window.supabase.createClient(APP_CONFIG.SUPABASE_URL,APP_CONFIG.SUPABASE_ANON_KEY);
const {data:{session}}=await client.auth.getSession();user=session?.user||null;
client.auth.onAuthStateChange((_e,s)=>{user=s?.user||null;boot()});await boot()}
async function boot(){if(!user){show("setup");return} $("logout").classList.remove("hidden");
const {data:m,error}=await client.from("members").select("room_id,display_name,rooms(id,invite_code)").eq("user_id",user.id).maybeSingle();
if(error){show("pair");msg("pairmsg","データベース設定を確認してください："+error.message);return}
if(!m){show("pair");return}profile=m;room=m.rooms;show("app");$("roomLabel").textContent="ルーム："+room.invite_code;$("settingsCode").textContent=room.invite_code;$("myName").value=m.display_name||"";$("dateLabel").textContent=new Date().toLocaleDateString("ja-JP",{month:"long",day:"numeric",weekday:"short"});await loadHistory();await loadTodayWorkout();renderWorkout()}
$("signup").onclick=async()=>{const {error}=await client.auth.signUp({email:$("email").value,password:$("password").value});msg("authmsg",error?.message||"確認メールを確認してください。メール認証後にログインできます。")};
$("login").onclick=async()=>{const {error}=await client.auth.signInWithPassword({email:$("email").value,password:$("password").value});msg("authmsg",error?.message||"ログインしました。")};
$("logout").onclick=async()=>{await client.auth.signOut();user=null;boot()};
$("createRoom").onclick=async()=>{const name=$("displayName").value.trim()||"自分";const {data,error}=await client.rpc("create_pair_room",{p_display_name:name});if(error){msg("pairmsg",error.message);return} $("inviteCode").textContent=data;$("created").classList.remove("hidden");msg("pairmsg","ルームを作成しました。もう1人はこのコードで参加できます。");await boot()};
$("copyCode").onclick=()=>navigator.clipboard.writeText($("inviteCode").textContent).then(()=>toast("コピーしました"));
$("joinRoom").onclick=async()=>{const code=$("joinCode").value.trim().toUpperCase(),name=$("displayName").value.trim()||"彼女";const {error}=await client.rpc("join_pair_room",{p_invite_code:code,p_display_name:name});msg("pairmsg",error?.message||"参加しました！");if(!error)await boot()};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".tabpage").forEach(x=>x.classList.toggle("hidden",x.id!==b.dataset.tab));if(b.dataset.tab==="progress")loadHistory()});
document.querySelectorAll(".mode").forEach(b=>b.onclick=()=>{mode=b.dataset.mode;checked.clear();document.querySelectorAll(".mode").forEach(x=>x.classList.toggle("active",x===b));renderWorkout()});
function localDate(){
  const d=new Date(),y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,"0"),day=String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
}
async function loadTodayWorkout(){
  const {data,error}=await client.from("workouts").select("*").eq("user_id",user.id).eq("logged_on",localDate()).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(error){console.warn("今日のトレーニング読込:",error.message);return}
  todayWorkoutId=data?.id||null;
  if(data){
    mode=data.kind||"strength";
    const list=mode==="strength"?workouts:mode==="walk"?walk:[];
    checked=new Set((data.completed||[]).map(name=>list.findIndex(x=>x[0]===name)).filter(i=>i>=0));
    document.querySelectorAll(".mode").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));
  }else{checked.clear();todayWorkoutId=null}
}
function renderWorkout(){const data=mode==="strength"?workouts:mode==="walk"?walk:[];$("workoutList").innerHTML=mode==="rest"?'<div class="panel"><h3>今日は回復の日 🌿</h3><p class="muted">休息もトレーニングの一部。軽いストレッチや睡眠を大切に。</p></div>':data.map((e,i)=>`<article class="exercise"><div class="exrow"><div><div class="exname">${i+1}. ${e[0]}</div><div class="tag">${e[1]}</div></div><span class="small muted">${checked.has(i)?"完了":"未完了"}</span></div><div class="targets"><div class="target">彼女<b>${e[2]}</b></div><div class="target">あなた<b>${e[3]}</b></div></div><div class="checkrow"><span>実施できたらチェック</span><input aria-label="${e[0]}完了" type="checkbox" data-i="${i}" ${checked.has(i)?"checked":""}></div></article>`).join("");
$("workoutList").querySelectorAll("input").forEach(c=>c.onchange=()=>{c.checked?checked.add(+c.dataset.i):checked.delete(+c.dataset.i);renderWorkout()});const n=data.length;$("doneCount").textContent=`${checked.size} / ${n}`;$("progressFill").style.width=(n?checked.size/n*100:0)+"%";$("saveWorkout").disabled=mode==="rest"||!checked.size;$("saveWorkout").textContent=mode==="rest"?"休息日":"今日の達成を保存"}
$("saveWorkout").onclick=async()=>{
  const data=mode==="strength"?workouts:walk;
  const payload={user_id:user.id,room_id:room.id,kind:mode,completed:[...checked].map(i=>data[i][0]),total:data.length,logged_on:localDate()};
  let result;
  if(todayWorkoutId) result=await client.from("workouts").update(payload).eq("id",todayWorkoutId).select("id").single();
  else result=await client.from("workouts").insert(payload).select("id").single();
  if(result.error){toast(result.error.message);return}
  todayWorkoutId=result.data.id;
  toast("今日の達成を保存しました！");
  renderWorkout();loadHistory();
};
$("saveMetric").onclick=async()=>{const w=$("weight").value?Number($("weight").value):null,z=$("waist").value?Number($("waist").value):null;if(w===null&&z===null){toast("体重かウエストを入力してください");return}const {error}=await client.from("metrics").insert({user_id:user.id,room_id:room.id,person_label:$("metricPerson").value,weight:w,waist:z});toast(error?.message||"記録しました");if(!error){$("weight").value="";$("waist").value="";loadHistory()}};
function chartSvg(rows,key,unit){
  const points=rows.filter(x=>x[key]!==null&&x[key]!==undefined&&Number.isFinite(Number(x[key])));
  if(!points.length)return '<p class="muted small chartempty">この期間の記録はまだありません。</p>';
  const W=320,H=174,L=34,R=12,T=12,B=30,innerW=W-L-R,innerH=H-T-B;
  const vals=points.map(x=>Number(x[key]));
  let min=Math.min(...vals),max=Math.max(...vals);
  if(min===max){min-=1;max+=1}
  const pad=(max-min)*0.15;min-=pad;max+=pad;
  const coords=points.map((x,i)=>({x:L+(points.length===1?innerW/2:i*innerW/(points.length-1)),y:T+(max-Number(x[key]))/(max-min)*innerH,v:Number(x[key]),date:x.recorded_at}));
  const poly=coords.map(p=>`${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const dots=coords.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="#111"><title>${new Date(p.date).toLocaleDateString("ja-JP")} ${p.v}${unit}</title></circle>`).join("");
  const first=new Date(points[0].recorded_at).toLocaleDateString("ja-JP",{month:"numeric",day:"numeric"});
  const last=new Date(points[points.length-1].recorded_at).toLocaleDateString("ja-JP",{month:"numeric",day:"numeric"});
  const latest=points[points.length-1];
  return `<div class="chartlatest"><strong>${Number(latest[key]).toFixed(1)} ${unit}</strong><span class="muted small">最新 · ${new Date(latest.recorded_at).toLocaleDateString("ja-JP")}</span></div>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${key==="weight"?"体重":"ウエスト"}の推移グラフ">
    <line x1="${L}" y1="${T+innerH}" x2="${W-R}" y2="${T+innerH}" stroke="#e8e8e8"/>
    <line x1="${L}" y1="${T+innerH/2}" x2="${W-R}" y2="${T+innerH/2}" stroke="#eee" stroke-dasharray="3 4"/>
    <polyline points="${poly}" fill="none" stroke="#111" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots}
    <text x="${L}" y="${H-8}" font-size="10" fill="#888">${first}</text>
    <text x="${W-R}" y="${H-8}" text-anchor="end" font-size="10" fill="#888">${last}</text>
  </svg><p class="chartcount">${points.length}件の記録</p>`;
}
function renderCharts(metrics){
  const person=$("chartPerson")?.value||"自分";
  const range=$("chartRange")?.value||"30";
  let rows=metrics.filter(x=>person==="all"||x.person_label===person);
  if(range!=="all"){
    const since=new Date();since.setDate(since.getDate()-Number(range)+1);since.setHours(0,0,0,0);
    rows=rows.filter(x=>new Date(x.recorded_at)>=since);
  }
  $("weightChart").innerHTML=chartSvg(rows,"weight","kg");
  $("waistChart").innerHTML=chartSvg(rows,"waist","cm");
}
let cachedMetrics=[];
async function loadHistory(){
  if(!room)return;
  const [{data:ms,error:e1},{data:ws,error:e2}]=await Promise.all([
    client.from("metrics").select("*").eq("room_id",room.id).order("recorded_at",{ascending:true}),
    client.from("workouts").select("*").eq("room_id",room.id).order("created_at",{ascending:false})
  ]);
  if(e1||e2){toast((e1||e2).message);return}
  cachedMetrics=ms||[];
  renderCharts(cachedMetrics);
  const all=[...cachedMetrics.map(x=>({...x,_type:"metric"})),...(ws||[]).map(x=>({...x,_type:"workout"}))]
    .sort((a,b)=>new Date(b.recorded_at||b.created_at)-new Date(a.recorded_at||a.created_at));
  const recent=all.slice(0,20);
  $("history").innerHTML=recent.length?recent.map(x=>{
    const ownRecord=x.user_id===user.id;
    const deleteButton=ownRecord
      ?`<button type="button" class="delete-record" data-record-type="${x._type}" data-record-id="${x.id}" style="margin-top:8px;padding:6px 12px;border:1px solid #ccc;border-radius:8px;background:#fff;color:#555;cursor:pointer">削除</button>`
      :"";
    return x._type==="metric"
      ?`<div class="historyitem"><b>${x.person_label||"メンバー"} · 体型記録</b><div>${new Date(x.recorded_at).toLocaleDateString("ja-JP")}　体重 ${x.weight??"—"} kg　ウエスト ${x.waist??"—"} cm</div>${deleteButton}</div>`
      :`<div class="historyitem"><b>トレーニング · ${x.kind==="strength"?"全身トレ":x.kind==="walk"?"ウォーキング":"休息日"}</b><div>${x.logged_on}　${x.completed?.length||0}/${x.total} 種目達成</div>${deleteButton}</div>`;
  }).join("")
    :'<p class="muted small">まだ記録がありません。</p>';

  $("history").querySelectorAll(".delete-record").forEach(button=>{
    button.onclick=async()=>{
      const type=button.dataset.recordType;
      const id=button.dataset.recordId;
      const table=type==="metric"?"metrics":"workouts";
      const label=type==="metric"?"体重・ウエストの記録":"トレーニング記録";
      if(!confirm(`この${label}を削除しますか？この操作は取り消せません。`))return;
      button.disabled=true;
      const {error}=await client.from(table).delete().eq("id",id).eq("room_id",room.id).eq("user_id",user.id);
      if(error){
        toast("削除できませんでした："+error.message);
        button.disabled=false;
        return;
      }
      toast("記録を削除しました");
      await loadHistory();
    };
  });
}
$("chartPerson").onchange=()=>renderCharts(cachedMetrics);
$("chartRange").onchange=()=>renderCharts(cachedMetrics);
$("weekPlan").innerHTML=[["月","全身トレーニング"],["火","ウォーキング20〜30分"],["水","休息"],["木","全身トレーニング"],["金","ウォーキング20〜30分"],["土","全身トレーニング"],["日","休息"]].map(x=>`<div class="day"><b>${x[0]}曜日</b><span class="muted small">${x[1]}</span></div>`).join("");
$("saveName").onclick=async()=>{const {error}=await client.from("members").update({display_name:$("myName").value.trim()}).eq("user_id",user.id);msg("profileMsg",error?.message||"表示名を保存しました。")};
$("copySettings").onclick=()=>navigator.clipboard.writeText(room.invite_code).then(()=>toast("コピーしました"));
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});
init();
