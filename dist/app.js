let passwordMode=false,passwordSetupRequired=false;try{const entryType=new URLSearchParams(location.hash.slice(1)).get('type');if(entryType==='invite'||entryType==='recovery'||new URLSearchParams(location.search).get('type')==='invite')sessionStorage.setItem('mylist-password-setup','1');passwordSetupRequired=sessionStorage.getItem('mylist-password-setup')==='1'}catch{}
const sb=supabase.createClient('https://radskybbymadavveatzn.supabase.co','sb_publishable_VJh0qSiBA0OIcG7YqnLyjA_-YwiTlMT',{auth:{storageKey:'mylist-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap=s=>s?s.charAt(0).toLocaleUpperCase('ro')+s.slice(1):s;
let profiles=[],profileDraft=null,profileSaving=false,presencePaint=null;
let families=[],invitations=[],reorderGesture=null;
let user=null,accounts=[],lists=[],members=[],items=[],selected=null,view='home',scope='all',busy=false,fetching=false,hideDone=false,synced=false,channel=null,poll=null;
const current=()=>lists.find(l=>l.id===selected),active=()=>lists.filter(l=>!l.completed_at),mine=l=>l.owner_id===user?.id,shared=l=>members.some(m=>m.list_id===l.id),listItems=id=>items.filter(i=>i.list_id===id).sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id)),me=()=>accounts.find(a=>a.user_id===user?.id);
const modal=$('modal'),form=$('modalForm');
const shell=document.querySelector('.shell');
const addListPanel=$('addListPanel');
const newListForm=$('newListForm'),newListButton=$('showNewList'),newListName=$('newListName'),newListStore=$('newListStore');
const activeListRows=$('activeListRows');
const bottomNav=document.querySelector('.bottom-nav');
const bottomNavButtons=[...bottomNav.querySelectorAll('button')];
const bottomNavSelection=bottomNav.querySelector('.bottom-nav-selection');
function contentScroller(){
 return getComputedStyle(shell).overflowY==='auto'?shell:document.scrollingElement;
}
let themePreference=localStorage.getItem('mylist-theme')||'system';const systemTheme=matchMedia('(prefers-color-scheme:dark)');
function syncThemeControls(){
 const toggle=$('theme-toggle');
 if(!toggle)return;
 const light=document.documentElement.dataset.theme==='light';
 toggle.checked=light;
 $('theme-mode').textContent=light?'Light':'Dark';
 $('theme-system').checked=themePreference==='system';
}
function applyTheme(){const dark=themePreference==='dark'||themePreference==='system'&&systemTheme.matches;const theme=dark?'dark':'light';if(typeof window.mylistApplySurfaceTheme==='function')window.mylistApplySurfaceTheme(theme);else{const root=document.documentElement,color=dark?'#101c19':'#f1f6f4';document.querySelector('meta[name="theme-color"]')?.setAttribute('content',color);root.style.backgroundColor=color;root.style.colorScheme=theme;root.dataset.theme=theme}syncThemeControls()}
function setTheme(v){themePreference=v;localStorage.setItem('mylist-theme',v);applyTheme()}systemTheme.addEventListener('change',applyTheme);applyTheme();
function toast(t,compact=false){$('toast').classList.toggle('compact',compact);$('toast').textContent=t;$('toast').style.display='block';clearTimeout(window.tt);window.tt=setTimeout(()=>$('toast').style.display='none',5000)}
function status(t){$('syncStatus').querySelector('small').textContent=t;$('syncStatus').className='sync-status '+(!navigator.onLine?'offline':!synced?'saving':'')}
function dismissKeyboard(container=document){
 const field=document.activeElement;
 if(field?.matches('input:not([type]),input[type="text"],input[type="email"],input[type="password"],textarea')&&container.contains(field))field.blur();
}
function openModal(html,submit){const save=form.querySelector('.actions .primary');save.textContent='Salvează';save.disabled=false;save.classList.remove('danger-confirm');form.querySelector('.actions').style.display=submit?'flex':'none';$('modalBody').innerHTML='<button type="button" class="modal-close" aria-label="Închide" onclick="modal.close()">×</button>'+html;form.onsubmit=submit||((e)=>e.preventDefault());if(!modal.open){dismissKeyboard();modal.showModal()}}
function closeModal(){modal.close()}
async function action(op,p={},afterCommit=null){
 if(busy)throw Error('Așteaptă salvarea curentă');
 if(!navigator.onLine)throw Error('Fără conexiune. Modificarea nu a fost salvată.');
 busy=true;synced=false;status('Se salvează…');
 try{
  const r=await sb.rpc('mylist_action',{op,p});if(r.error)throw r.error;
  // Visual feedback must never prevent reconciliation after a confirmed write.
  if(afterCommit)try{await afterCommit()}catch{}
  try{await load(true)}catch(error){
   // The server already created the list. The next sync can recover the display.
   if(op!=='create')throw error;
  }
  return r.data;
 }finally{busy=false;status(synced?'Sincronizat':'Salvarea nu este confirmată')}
}
function handleError(e){toast(e.message||'Operația nu a reușit. Încearcă din nou.');status(navigator.onLine?'Salvarea nu este confirmată':'Fără conexiune')}
let lastFamilySnapshot='';let fetchTask=Promise.resolve();function load(force=false){const task=fetchTask.then(()=>loadData(force));fetchTask=task.catch(()=>{});return task}
async function loadData(force=false){if(!user)return;fetching=true;try{
 const results=await Promise.all(['mylist_lists','mylist_items','mylist_members','mylist_accounts','mylist_profiles','mylist_families','mylist_invitations'].map(t=>sb.from(t).select('*')));for(const r of results)if(r.error)throw r.error;
 const [ls,it,ms,ac,pr,fa,iv]=results.map(r=>r.data);families=fa;invitations=iv;if(!ac.some(a=>a.user_id===user.id&&a.accepted_at)){lists=[];items=[];members=[];accounts=[];profiles=[];profileDraft=null;clearInterval(poll);if(channel){sb.removeChannel(channel);channel=null}MyListPush.logout();authScreen('Accesul la MyList a fost retras. Ai nevoie de o invitație nouă.');return}const changed=JSON.stringify([ls,it,ms,ac,pr,fa,iv])!==lastFamilySnapshot;lastFamilySnapshot=JSON.stringify([ls,it,ms,ac,pr,fa,iv]);[lists,items,members,accounts,profiles]=[ls,it,ms,ac,pr];MyListPush.openPendingList();synced=true;if(changed||force)render();status('Sincronizat');
 }catch(e){synced=false;status(navigator.onLine?'Conexiune întreruptă':'Fără conexiune');if(force)throw e}finally{fetching=false}}
function authScreen(message='Acces pentru persoanele invitate.'){document.body.dataset.view='auth';closeNewListForm(false);document.querySelector('.presence').innerHTML='';$('main').hidden=true;$('loginPanel').hidden=false;$('loginMessage').textContent=message}
async function login(e){e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;$('loginMessage').textContent='Se conectează…';try{const r=await sb.auth.signInWithPassword({email:$('loginEmail').value.trim(),password:$('loginPassword').value});if(r.error)throw r.error;$('loginPassword').value='';}catch(e){$('loginMessage').textContent=e.code==='invalid_credentials'?'E-mail sau parolă incorectă.':e.code==='email_not_confirmed'?'Adresa de e-mail nu este confirmată.':'Conectarea nu a reușit. Verifică datele și conexiunea.'}finally{b.disabled=false}}
async function startSession(session){if(!session){MyListPush.clear();passwordMode=false;$('passwordPanel').hidden=true;user=null;lists=[];items=[];members=[];accounts=[];profiles=[];profileDraft=null;clearInterval(poll);if(channel){sb.removeChannel(channel);channel=null}authScreen();return}user=session.user;restoreRefreshState();try{const r=await sb.rpc('mylist_action',{op:'accept',p:{}});if(r.error)throw r.error;$('loginPanel').hidden=true;$('main').hidden=false;await load(true);clearInterval(poll);poll=setInterval(()=>{if(document.visibilityState==='visible'&&!busy)load()},3000);startPresence();MyListPush.init();checkVersion();if(passwordSetupRequired||!ownProfile().alias?.trim())showPasswordSetup()}catch(e){authScreen(e.message||'Acces indisponibil')}}
async function logout(){await MyListPush.logout();passwordSetupRequired=false;try{sessionStorage.removeItem('mylist-password-setup')}catch{}await sb.auth.signOut({scope:'local'});await startSession(null)}
function setView(v){
 const enteringAddList=v==='add-list'&&view!==v,enteringHome=v==='home'&&view!==v;
 view=v;render();
 if(enteringAddList||enteringHome)contentScroller().scrollTop=0;
 if(v==='settings')MyListPush.refresh();
}
function selectList(id){selected=id;view='lists';render();startPresence()}
function setScope(v){scope=v;render()}
function authorDots(item,list){
 if(!shared(list)||!item.added_by)return null;
 return profiles.find(p=>p.user_id===item.added_by)||null;
}
function render(){reorderGesture?.cancel();if(passwordMode)return;
 if(!user)return;document.body.dataset.view=view;document.body.dataset.order='manual';$('main').hidden=false;
 const activeNavIndex=bottomNavButtons.findIndex(button=>button.dataset.view===view);
 bottomNavButtons.forEach((button,index)=>{
  if(index===activeNavIndex)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 });
 bottomNavSelection.hidden=activeNavIndex<0;
 bottomNav.style.setProperty('--nav-active-index',activeNavIndex);
 $('homePanel').hidden=view!=='home';
 $('settingsPanel').hidden=view!=='settings';
 addListPanel.hidden=view!=='add-list';
 $('cards').style.display=view==='lists'?'flex':'none';
 document.querySelector('.add').style.display=view==='lists'&&active().length?'flex':'none';
 document.querySelector('.workspace').hidden=view==='home'||view==='settings'||view==='add-list';
 if(view==='home'){renderHome();startPresence();return}
 if(view==='settings'){renderSettings();startPresence();return}
 if(view==='add-list'){renderActiveListRows();startPresence();return}
 if(view==='history'){renderHistory();MyListPush.revealArchive();startPresence();return}
 let shown=active();
 if(!shown.some(l=>l.id===selected))selected=shown[0]?.id||null;
 $('cards').innerHTML=shown.map(l=>`<div class="list-card ${selected===l.id?'chosen':''}" role="button" tabindex="0" onclick="selectList('${l.id}')" onkeydown="if(event.target===this&&event.key==='Enter')selectList('${l.id}')"><span class="store-icon">${listIcon(l)}</span><div class="list-card-label"><h3>${esc(l.name)}</h3><small class="card-meta">${listVisibilityIcon(l)}<span>${listItems(l.id).filter(i=>!i.done).length} de cumpărat</span></small></div><button class="list-menu" aria-label="Opțiuni pentru ${esc(l.name)}" onclick="event.stopPropagation();listOptions('${l.id}')">⋯</button></div>`).join('');
 document.querySelectorAll('#listScopes button').forEach(b=>b.classList.toggle('active',b.dataset.scope===scope));
 const l=current();$('listTitle').textContent=l?.name||'Nicio listă activă';$('listSubtitle').textContent='';$('listVisibility').innerHTML=l?listVisibilityIcon(l):'';
 $('syncStatus').style.display=l?'':'none';document.querySelector('.panel-head .list-menu').style.display=l?'':'none';document.querySelector('.add').style.display=l?'flex':'none';$('filters').innerHTML='';
 const rows=l?listItems(l.id):[],todo=rows.filter(i=>!i.done),bought=rows.filter(i=>i.done);
 const itemMarkup=i=>{const author=authorDots(i,l);return `<div class="item ${i.done?'done':''}" data-id="${i.id}" ${i.done?`onpointerdown="startPurchasedSwipe(event,'${i.id}')"`:''}>${i.done?`<button type="button" class="item-delete" aria-label="Șterge ${esc(i.name)} din listă" title="Șterge produsul cumpărat" onclick="removeBoughtItem('${i.id}')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg></button>`:`<button class="drag-handle${author?' author-dots avatar-'+avatarColor(author.color):''}" ${author?.alias?`title="Adăugat de ${esc(author.alias)}"`:''} aria-label="Mută ${esc(i.name)}${author?.alias?' · Adăugat de '+esc(author.alias):''}"  onpointerdown="startReorder(event,'${i.id}')" onkeydown="reorderKey(event,'${i.id}')">${'<i></i>'.repeat(6)}</button>`}<button class="check ${i.done?'done':''}" aria-label="${i.done?'Debifează':'Cumpărat'} ${esc(i.name)}" onclick="toggleItem('${i.id}')">${i.done?'✓':''}</button><div class="item-info" role="button" tabindex="0" onclick="editItem('${i.id}')" onkeydown="if(event.key==='Enter')editItem('${i.id}')"><b>${esc(i.name)}</b>${i.important?'<span class="priority">Important</span>':''}</div><button class="qty" aria-label="Modifică cantitatea pentru ${esc(i.name)}" onclick="editItem('${i.id}',true)">${formatQty(i)}</button></div>`};
 $('items').innerHTML=rows.length?`<div class="purchase-group-title">De cumpărat <span>${todo.length}</span></div>${todo.map(itemMarkup).join('')}<div class="purchase-group-title purchased">Produse cumpărate <button type="button" aria-expanded="${!hideDone}" onclick="hideDone=!hideDone;render()">${hideDone?'Arată':'Ascunde'} · ${bought.length}</button></div>${hideDone?'':bought.map(itemMarkup).join('')}`:'<div class="empty">Niciun produs aici, deocamdată.</div>';
 const n=bought.length;$('progressText').innerHTML=rows.length?`<span class="live-progress"><i style="width:${n/rows.length*100}%"></i></span><span>${n} din ${rows.length} cumpărate</span>`:'';status(synced?'Sincronizat':'Se conectează…');startPresence();
}
/* Home is a read-only projection of the same authorized list and item state. */
function renderHome(){
 const shown=active(),stats=shown.map(list=>{const rows=listItems(list.id);const done=rows.filter(i=>i.done).length;return {list,total:rows.length,done}});
 const total=stats.reduce((n,x)=>n+x.total,0),done=stats.reduce((n,x)=>n+x.done,0),remaining=total-done;
 const pct=total?Math.round(done/total*100):0;
 const name=ownProfile().alias?.trim(),greeting=name?'Bună, '+esc(name)+'!':'Bună!';
 const bar=n=>'<span class="home-progress" aria-hidden="true"><i style="width:'+n+'%"></i></span>';
 $('homePanel').innerHTML=`<div class="home-hero"><div class="home-hero-top"><div><small>Cumpărături în familie</small><h1>${greeting}</h1><p>${remaining} ${remaining===1?'produs rămas':'produse rămase'} de cumpărat</p></div><div class="home-total"><strong>${done}/${total}</strong><small>cumpărate</small></div></div><div class="home-hero-bottom">${bar(pct)}<small>${pct}%</small></div></div>
 <div class="home-lists"><div class="home-heading"><h2>Listele mele</h2><button class="home-new" type="button" onclick="newList()"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg> Listă nouă</button></div><div class="home-grid">${stats.map(({list,total,done})=>`<button class="home-list-card" type="button" data-home-list="${esc(list.id)}" aria-label="${esc(list.name)} · ${shared(list)?'Listă partajată':'Listă personală'} · ${total-done} de cumpărat"><span class="home-card-top"><span class="store-icon" aria-hidden="true">${listIcon(list)}</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></span><span class="home-name">${esc(list.name)}</span><span class="home-card-meta">${listVisibilityIcon(list)}<span>${total-done} de cumpărat</span></span>${bar(total?done/total*100:0)}</button>`).join('')||'<p class="home-empty">Nu ai liste active.</p>'}</div></div>`;
}
$('homePanel').addEventListener('click',event=>{
 const button=event.target.closest('button[data-home-list]');
 if(!button||!active().some(l=>l.id===button.dataset.homeList))return;
 selectList(button.dataset.homeList);
 contentScroller().scrollTop=0;
 $('listTitle').focus({preventScroll:true});
});
function formatQty(i){return esc(Number(i.quantity).toLocaleString('ro-RO')+' '+i.unit)}
function readQuantity(input){
 const value=input.value.trim();
 const quantity=/^(?:[0-9]+(?:[.,][0-9]+)?|[.,][0-9]+)$/.test(value)?Number(value.replace(',','.')):NaN;
 if(quantity>=0.01&&quantity<=1000000)return quantity;
 input.setCustomValidity('Introdu o cantitate între 0,01 și 1 000 000 (de exemplu 0,5).');
 input.oninput=()=>input.setCustomValidity('');
 input.reportValidity();
 return null;
}
async function addItems(e){
 e.preventDefault();
 const name=cap($('quick').value.trim());
 if(!name||!current())return;
 const quantity=readQuantity($('quickAmount'));
 if(quantity===null)return;
 try{
  await action('add',{list_id:selected,name,quantity,unit:$('quickUnit').value});
  $('quick').value='';$('quickAmount').value='1';$('quickUnit').value='buc.';dismissKeyboard($('quick').form);
 }catch(e){handleError(e)}
}
function purchaseRow(id){return Array.from($('items').querySelectorAll('.item')).find(row=>row.dataset.id===id)}
async function toggleItem(id){
 const i=items.find(x=>x.id===id);if(!i||busy)return;
 const uid=user?.id,listId=i.list_id,done=!i.done;
 const isVisible=()=>user?.id===uid&&view==='lists'&&selected===listId&&!passwordMode;
 let leaving=null,animation=null;
 try{
  await action('edit',{list_id:listId,id,done},async()=>{
   if(!isVisible()||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
   const row=purchaseRow(id);
   if(!row||row.classList.contains('done')===done||typeof row.animate!=='function')return;
   leaving=row;
   const height=row.getBoundingClientRect().height,style=getComputedStyle(row);
   row.classList.add('completing');
   const check=row.querySelector('.check');check.textContent=done?'✓':'';check.disabled=true;
   const initial={height:height+'px',minHeight:'0px',paddingTop:style.paddingTop,paddingBottom:style.paddingBottom,borderBottomWidth:style.borderBottomWidth};
   animation=row.animate([
    {...initial,opacity:1,transform:'translateX(0) scale(1)'},
    {...initial,opacity:.7,transform:'translateX(10px) scale(.99)',offset:.36},
    {height:'0px',minHeight:'0px',paddingTop:'0px',paddingBottom:'0px',borderBottomWidth:'0px',opacity:0,transform:'translateX(26px) scale(.96)'}
   ],{duration:420,easing:'cubic-bezier(.22,.75,.22,1)',fill:'forwards'});
   // A detached row, suspended tab or cancelled animation cannot block synchronization.
   let timer;try{await Promise.race([animation.finished,new Promise(resolve=>{timer=setTimeout(resolve,480)})])}catch{}finally{clearTimeout(timer)}
  });
  if(user?.id!==uid)return;
  if(lists.find(l=>l.id===listId)?.completed_at)toast('Lista este completă · mutată în Istoric');
  else if(isVisible()&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
   const row=purchaseRow(id);
   if(row&&row.classList.contains('done')===done&&typeof row.animate==='function'){
    row.animate([{opacity:0,transform:'translateY(-9px) scale(.98)'},{opacity:1,transform:'none'}],{duration:300,easing:'cubic-bezier(.22,.75,.22,1)'});
   }
  }
 }catch(e){handleError(e)}
 finally{
  if(leaving?.isConnected){animation?.cancel();leaving.classList.remove('completing');const check=leaving.querySelector('.check');if(check){check.disabled=false;check.textContent=i.done?'✓':''}}
 }
}
const presets=[['ATAC by Auchan','atac'],['Lidl','lidl'],['Kaufland','kaufland'],['PENNY','penny'],['La Doi Pași','doi'],['Piață','market'],['Drumeție','hike']];
for(const [label,value] of presets)newListStore.add(new Option(label,value));
newListStore.addEventListener('change',()=>{
 const preset=presets.find(([,value])=>value===newListStore.value);
 if(preset){
  newListName.value=preset[0];
  newListName.setCustomValidity('');
 }
});
newListName.addEventListener('input',()=>newListName.setCustomValidity(''));

function renderActiveListRows(){
 const openLists=active().sort((a,b)=>(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0));
 activeListRows.innerHTML=openLists.map(list=>`
  <li><button type="button" class="active-list-row" data-list-id="${esc(list.id)}">
   <span class="store-icon" aria-hidden="true">${listIcon(list)}</span>
   <span class="active-list-text"><strong>${esc(list.name)}</strong>
   <small class="card-meta">${listVisibilityIcon(list)}<span>${listItems(list.id).filter(item=>!item.done).length} de cumpărat</span></small></span>
   <span class="active-list-chevron" aria-hidden="true"></span>
  </button></li>`).join('');
 $('emptyActiveLists').hidden=openLists.length>0;
}
activeListRows.addEventListener('click',event=>{
 const button=event.target.closest('button[data-list-id]');
 if(!button)return;
 selectList(button.dataset.listId);
 contentScroller().scrollTop=0;
 $('listTitle').focus({preventScroll:true});
});

function newList(){
 if(view!=='add-list')setView('add-list');
 newListForm.hidden=false;
 newListButton.setAttribute('aria-expanded','true');
 newListName.focus();
}
function closeNewListForm(restoreFocus=true){
 newListForm.reset();
 newListName.setCustomValidity('');
 newListForm.hidden=true;
 newListButton.setAttribute('aria-expanded','false');
 if(restoreFocus)newListButton.focus();
}
async function submitNewList(event){
 event.preventDefault();
 const name=cap(newListName.value.trim());
 if(!name){
  newListName.setCustomValidity('Introdu numele listei.');
  newListName.reportValidity();
  return;
 }
 const fields=event.currentTarget.querySelector('fieldset');
 if(fields.disabled)return;
 const userId=user.id;
 const store=newListStore.value;
 fields.disabled=true;
 try{
  await action('create',{name,store});
  if(user?.id!==userId)return;
  closeNewListForm(view==='add-list'&&!addListPanel.hidden&&!newListForm.hidden);
  toast(synced?'Listă creată.':'Listă creată. Va apărea după sincronizare.');
 }catch(error){if(user?.id===userId)handleError(error)}
 finally{fields.disabled=false}
}
function listOptions(id){const l=lists.find(x=>x.id===id);openModal(`<h2>${esc(l.name)}</h2>${mine(l)?`<button type="button" class="menu-action" onclick="renameList('${id}')">Redenumește</button><button type="button" class="menu-action" onclick="shareList('${id}')">Distribuie / Gestionează accesul</button>`:''}<button type="button" class="menu-action" onclick="restoreList('${id}')">${l.completed_at?'Restaurează':'Refolosește lista'}</button>${mine(l)?`<button type="button" class="menu-action danger" onclick="deleteList('${id}')">Șterge lista</button>`:'<p>Acces partajat · poți modifica produsele.</p>'}`)}
function renameList(id){openModal(`<h2>Redenumește lista</h2><label for="name">Nume</label><input id="name" required maxlength="60" value="${esc(lists.find(l=>l.id===id).name)}">`,async e=>{e.preventDefault();try{await action('rename',{list_id:id,name:cap($('name').value.trim())});closeModal()}catch(e){handleError(e)}})}
async function restoreList(id){try{await action('restore',{list_id:id});selected=id;scope='all';view='lists';render();closeModal();toast('Lista a fost restaurată, cu toate produsele debifate')}catch(e){handleError(e)}}
function deleteList(id){openModal('<h2>Șterge lista?</h2><p>Lista nu va mai apărea nici pentru persoanele cu care este partajată.</p>',async e=>{e.preventDefault();try{await action('delete',{list_id:id});closeModal();toast('Lista a fost ștearsă')}catch(e){handleError(e)}})}
function editItem(id,qtyOnly=false){const i=items.find(x=>x.id===id);if(!i)return;const units=['buc.','st.','kg','g','l','ml','leg.','sac','set'];if(!units.includes(i.unit))units.push(i.unit);openModal(`<h2>${qtyOnly?'Cantitate':'Detaliile produsului'}</h2>${qtyOnly?`<p>${esc(i.name)}</p>`:`<label for="editName">Produs</label><input id="editName" required maxlength="160" value="${esc(i.name)}">`}<label for="amount">Cantitate</label><input id="amount" type="text" required value="${esc(String(i.quantity).replace('.',','))}" inputmode="decimal"><label for="unit">Unitate</label><select id="unit">${units.map(u=>`<option ${u===i.unit?'selected':''}>${esc(u)}</option>`).join('')}</select>${qtyOnly?'':`<button type="button" id="importantToggle" class="important-toggle ${i.important?'selected':''}" aria-pressed="${i.important}" onclick="this.setAttribute('aria-pressed',this.getAttribute('aria-pressed')!=='true');this.classList.toggle('selected')">! Important</button><button type="button" class="menu-action danger" onclick="removeItem('${id}')">Șterge produsul</button>`}`,async e=>{e.preventDefault();const quantity=readQuantity($('amount'));if(quantity===null)return;const patch={list_id:i.list_id,id,quantity,unit:$('unit').value};if(!qtyOnly){patch.name=cap($('editName').value.trim());patch.important=$('importantToggle').getAttribute('aria-pressed')==='true'}try{await action('edit',patch);closeModal()}catch(e){handleError(e)}})}
async function removeItem(id){const i=items.find(x=>x.id===id);try{await action('remove',{list_id:i.list_id,id});closeModal()}catch(e){handleError(e)}}

// Purchased rows can be removed independently; pending rows keep their reorder handle.
async function removeBoughtItem(id){
 const item=items.find(i=>i.id===id);if(!item?.done||busy)return;
 const row=document.querySelector(`#items .item[data-id="${id}"]`);
 row?.classList.add('item-removing');
 try{await action('remove',{list_id:item.list_id,id});toast('Produs șters din listă',true)}
 catch(error){row?.classList.remove('item-removing');handleError(error)}
}
function startPurchasedSwipe(event,id){
 if(event.button!==0||busy||!items.some(i=>i.id===id&&i.done)||event.target.closest('.item-delete'))return;
 const row=event.currentTarget,pointer=event.pointerId,startX=event.clientX,startY=event.clientY;
 const threshold=Math.min(112,Math.max(72,row.getBoundingClientRect().width*.28));
 let horizontal=false,delta=0,suppressTimer;
 const suppressClick=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const cleanup=()=>{
  row.removeEventListener('pointermove',move);row.removeEventListener('pointerup',finish);row.removeEventListener('pointercancel',finish);row.removeEventListener('lostpointercapture',finish);
  if(row.hasPointerCapture(pointer))row.releasePointerCapture(pointer);
  row.classList.remove('item-swiping','swipe-ready');row.style.removeProperty('--swipe-x');
 };
 const move=e=>{
  if(e.pointerId!==pointer)return;
  const dx=e.clientX-startX,dy=e.clientY-startY;
  if(!horizontal){
   if(Math.max(Math.abs(dx),Math.abs(dy))<12)return;
   if(Math.abs(dy)>=Math.abs(dx)){cleanup();return;}
   horizontal=true;row.setPointerCapture(pointer);row.addEventListener('click',suppressClick,true);
  }
  if(e.cancelable)e.preventDefault();
  delta=dx;row.classList.add('item-swiping');row.classList.toggle('swipe-ready',Math.abs(dx)>=threshold);
  row.style.setProperty('--swipe-x',Math.max(-160,Math.min(160,dx))+'px');
 };
 const finish=e=>{
  if(e.pointerId!==pointer)return;
  const remove=e.type==='pointerup'&&horizontal&&Math.abs(delta)>=threshold&&row.isConnected;
  cleanup();
  if(horizontal){clearTimeout(suppressTimer);suppressTimer=setTimeout(()=>row.removeEventListener('click',suppressClick,true),400);}
  if(remove)removeBoughtItem(id);
 };
 row.addEventListener('pointermove',move);row.addEventListener('pointerup',finish);row.addEventListener('pointercancel',finish);row.addEventListener('lostpointercapture',finish);
}

function renderHistory(){const archived=lists.filter(l=>l.completed_at).sort((a,b)=>new Date(b.completed_at)-new Date(a.completed_at));$('listTitle').textContent='Istoric';$('listVisibility').innerHTML='';$('listSubtitle').textContent='Liste completate integral, gata de refolosit.';$('syncStatus').style.display='none';document.querySelector('.panel-head .list-menu').style.display='none';$('filters').innerHTML='';$('progressText').textContent='';$('items').innerHTML=archived.map(l=>`<article class="history-list ${MyListPush.archiveId()===l.id?'push-archive-target':''}"><div class="history-list-head"><span class="store-icon">${listIcon(l)}</span><div class="history-list-name"><h3>${esc(l.name)}</h3><small class="card-meta">${listVisibilityIcon(l)}<span>${listItems(l.id).length} produse · ${new Date(l.completed_at).toLocaleDateString('ro-RO')}</span></small></div><button class="outline" onclick="restoreList('${l.id}')">Restaurează</button></div><details><summary>Vezi produsele</summary><ul>${listItems(l.id).map(i=>`<li><span>${esc(i.name)}</span><span>${formatQty(i)}</span></li>`).join('')}</ul></details></article>`).join('')||'<div class="empty">Listele ajung aici automat după bifarea tuturor produselor.</div>'}
function shareList(id){const l=lists.find(x=>x.id===id);const others=accounts.filter(a=>a.user_id&&a.user_id!==user.id&&a.accepted_at);openModal(`<h2>Distribuie lista</h2><p>${esc(l.name)} · Alegi cine poate vedea și modifica această listă.</p>${others.length?others.map(a=>`<label class="setting-row"><span class="account-email">${esc(a.email)}</span><input type="checkbox" ${members.some(m=>m.list_id===id&&m.user_id===a.user_id)?'checked':''} onchange="changeShare('${id}','${a.user_id}',this)"></label>`).join(''):'<p>Nu există încă alți membri. Invită-i din Setări → Familia mea.</p>'}<p>Dacă nu selectezi pe nimeni, lista rămâne personală.</p>`)}
async function changeShare(id,uid,input){input.disabled=true;try{await action(input.checked?'share':'revoke',{list_id:id,user_id:uid});toast(input.checked?'Lista a fost partajată':'Accesul a fost retras')}catch(e){input.checked=!input.checked;handleError(e)}finally{input.disabled=false}}

function familySettings(){
 const family=families.find(f=>f.id===me()?.family_id);if(!family)return '';
 const administrator=family.admin_id===user.id,used=accounts.filter(a=>a.family_id===family.id).length,currentInvitations=invitations.filter(i=>i.family_id===family.id&&i.kind==='family'&&['pending','accepted'].includes(i.status)&&accounts.some(a=>a.email===i.email&&a.family_id===family.id)),pending=currentInvitations.filter(i=>i.status==='pending'),occupiedInvites=Math.max(0,used-1),available=Math.max(0,4-used);
 return `<div class="settings-section"><h3>Familia mea</h3><p>${used} din 4 locuri ocupate · ${available} ${available===1?'disponibil':'disponibile'}</p><p class="settings-caption">Administratorul și invitațiile în așteptare sunt incluse în cele 4 locuri.</p><div class="managed-accounts">${accounts.filter(a=>a.family_id===family.id).map(a=>{const p=profiles.find(p=>p.user_id===a.user_id),name=p?.alias||a.email;return `<div class="managed-account"><span class="managed-avatar avatar-${avatarColor(p?.color)}">${esc(avatarInitial(name))}</span><div class="managed-account-info"><strong>${esc(name)}</strong>${p?.alias?`<span>${esc(a.email)}</span>`:''}<span>${!a.accepted_at?'Invitație în așteptare':a.user_id===family.admin_id?'Administrator de familie':'Membru'}${a.user_id===user.id?' · Tu':''}</span></div>${administrator&&a.accepted_at&&a.user_id!==user.id&&a.user_id!==family.admin_id&&!a.is_admin?`<button type="button" class="outline account-delete family-member-remove" aria-label="Șterge membru ${esc(name)}" onclick="confirmRemoveFamilyMember('${a.user_id}')">Șterge membru</button>`:administrator&&!a.accepted_at?`<button type="button" class="outline family-member-remove" data-email="${esc(a.email)}" onclick="cancelInvite(this.dataset.email)">Retrage invitația</button>`:''}</div>`}).join('')}</div>${administrator&&available>0?`<h4>Invitațiile familiei mele</h4><p class="settings-caption">${occupiedInvites} din 3 locuri ocupate · ${available} ${available===1?'invitație disponibilă':'invitații disponibile'} · ${pending.length} în așteptare</p><form class="invite-form" onsubmit="invite(event)"><label for="inviteEmail">Adresa de e-mail</label><input id="inviteEmail" type="email" required autocomplete="email" placeholder="nume@exemplu.ro" ${used>=4?'disabled':''}><button class="primary" type="submit" ${used>=4?'disabled':''}>${used>=4?'Familia este completă':'Trimite invitația'}</button></form>${currentInvitations.map(i=>`<div class="managed-account"><div class="managed-account-info"><strong>${esc(i.email)}</strong><span>${({pending:'În așteptare',accepted:'Cont activ',cancelled:'Acces retras',failed:'E-mail netrimis'})[i.status]}</span></div>${i.status==='pending'?`<button type="button" class="outline" data-email="${esc(i.email)}" onclick="cancelInvite(this.dataset.email)">Retrage</button>`:''}</div>`).join('')}<p>Listele rămân personale până când alegi să le distribui unui membru al familiei.</p>`:''}</div>`;
}

function confirmRemoveFamilyMember(uid){
 const family=families.find(f=>f.id===me()?.family_id),account=accounts.find(a=>a.user_id===uid&&a.accepted_at);
 if(!family||family.admin_id!==user.id||!account||account.family_id!==family.id||account.is_admin||uid===user.id||uid===family.admin_id)return;
 const name=profiles.find(p=>p.user_id===uid)?.alias||account.email;
 openModal(`<h2>Ștergi membrul din familie?</h2><p><strong>${esc(name)}</strong></p><p class="account-removal-email">${esc(account.email)}</p><p>Persoana pierde accesul la MyList și este eliminată din listele altor membri. Locul ei devine disponibil pentru o invitație nouă.</p><p>Listele create de această persoană se păstrează. Conturile din celelalte aplicații nu sunt afectate.</p>`,async e=>{
  e.preventDefault();if(busy)return;const button=form.querySelector('.actions .primary');button.disabled=true;
  try{
   if(!navigator.onLine)throw Error('Fără conexiune. Membrul nu a fost șters.');
   busy=true;synced=false;status('Se salvează…');
   const r=await sb.rpc('mylist_remove_family_member',{target_user_id:uid});if(r.error)throw r.error;
   await load(true);closeModal();toast('Membru șters · loc disponibil',true);
  }catch(error){handleError(error);button.disabled=false}
  finally{busy=false;status(synced?'Sincronizat':'Salvarea nu este confirmată')}
 });
 const button=form.querySelector('.actions .primary');button.textContent='Șterge membru';button.classList.add('danger-confirm');
}

function confirmRemoveAccount(uid){
 if(!me()?.is_admin)return;const account=accounts.find(a=>a.user_id===uid&&a.accepted_at);
 if(!account||account.is_admin||uid===user.id)return;
 openModal(`<h2>Ștergi contul din MyList?</h2><p class="account-removal-email">${esc(account.email)}</p><p>Persoana pierde accesul la MyList și este eliminată din listele altor membri.</p><p>Listele create de această persoană se păstrează. Listele pe care le-a partajat rămân disponibile celorlalți participanți.</p><p>Conturile din MyCar, MyPet și MySubs nu sunt afectate. Pentru a reveni în MyList, persoana va avea nevoie de o invitație nouă.</p><label class="account-removal-confirm"><input id="confirmAccountRemoval" type="checkbox" required onchange="this.form.querySelector('.actions .primary').disabled=!this.checked"><span>Confirm ștergerea accesului din MyList.</span></label>`,async e=>{
  e.preventDefault();if(!$('confirmAccountRemoval')?.checked||busy)return;const button=form.querySelector('.actions .primary');button.disabled=true;
  try{await action('remove_account',{email:account.email});closeModal();toast('Cont șters din MyList',true)}
  catch(error){handleError(error);button.disabled=false}
 });
 const button=form.querySelector('.actions .primary');button.textContent='Șterge din MyList';button.classList.add('danger-confirm');button.disabled=true;
}

function renderSettings(){$('settingsPanel').innerHTML=`<h2>Setări</h2><div class="settings-section"><h3>Cont</h3><p class="account-email">${esc(user.email)} · ${me()?.is_admin?'Administrator MyList':families.some(f=>f.admin_id===user.id)?'Administrator de familie':'Membru'}</p><div class="data-actions"><button class="outline" onclick="showPasswordSetup(true)">Schimbă parola</button><button class="outline" onclick="logout()">Deconectare</button></div></div>${profileSettings()}<div class="settings-section"><h3>Afișare</h3><div id="themeControls"></div><label class="setting-row"><span>Arată produsele cumpărate</span><input type="checkbox" ${!hideDone?'checked':''} onchange="hideDone=!this.checked"></label></div>${MyListPush.settings()}${familySettings()}<div class="settings-section"><h3>Date și salvare</h3><p>Listele sunt salvate în contul tău. Cele partajate se actualizează automat, la câteva secunde.</p><div class="data-actions"><button class="outline" onclick="exportLists()">Exportă listele</button><button class="outline" onclick="$('importLists').click()">Importă liste</button></div><input id="importLists" type="file" accept="application/json" hidden onchange="importLists(this)"></div><div class="settings-section"><h3>Actualizare MyList</h3><p id="updateStatus" role="status">${esc(versionStatus)}</p><div class="data-actions"><button class="outline" onclick="checkVersion(true)">Verifică actualizările</button><button id="applyUpdate" class="primary refresh-button" onclick="refreshData()" ${latestVersion?'':'hidden'}>Actualizează aplicația</button></div></div><p class="settings-caption">MyList v${APP_VERSION}</p>`
 $('themeControls').append($('themeSwitchTemplate').content.cloneNode(true));
 syncThemeControls();
}
async function invite(e){e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const {data,error}=await sb.functions.invoke('mylist-invite',{body:{email:$('inviteEmail').value.trim()}});if(error){let msg='Invitația nu a fost trimisă';try{msg=(await error.context.json()).error||msg}catch{}throw Error(msg)}toast('Invitație trimisă pe e-mail',true);await load(true)}catch(e){handleError(e)}finally{b.disabled=false}}
async function cancelInvite(email){try{await action('cancel_invite',{email});toast('Invitația a fost retrasă')}catch(e){handleError(e)}}
function exportLists(){const data={app:'MyList',version:2,lists:lists.map(l=>({...l,items:listItems(l.id)}))};const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='MyList-export.json';a.click();URL.revokeObjectURL(a.href)}
async function importData(data){if(!Array.isArray(data)||data.length>100)throw Error('Fișier invalid sau prea multe liste');for(const l of data){if(typeof l.name!=='string'||!Array.isArray(l.items)||l.items.length>500)throw Error('Fișier invalid');const r=await action('create',{name:l.name,store:l.store||'custom'});for(const i of l.items){let name,quantity,unit,important;if(Array.isArray(i)){name=i[0];const q=String(i[3]).match(/^([\d.,]+)\s*(.*)$/);quantity=q?Number(q[1].replace(',','.')):1;unit=q?.[2]||'buc.';important=!!i[6]}else({name,quantity,unit,important}=i);await action('add',{list_id:r.id,name,quantity,unit,important})}}toast('Liste importate ca liste personale, cu produsele debifate')}
async function importLists(input){try{await importData(JSON.parse(await input.files[0].text()).lists)}catch(e){handleError(e)}}

async function moveItem(id,target){const i=items.find(x=>x.id===id);const rows=listItems(i.list_id).filter(x=>!x.done);const from=rows.findIndex(x=>x.id===id),to=rows.findIndex(x=>x.id===target);if(from<0||to<0||from===to)return;rows.splice(to,0,rows.splice(from,1)[0]);try{await action('reorder',{list_id:i.list_id,ids:rows.map(x=>x.id)})}catch(e){render();handleError(e)}}
function reorderKey(e,id){if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const rows=listItems(selected).filter(i=>!i.done),pos=rows.findIndex(i=>i.id===id),next=rows[pos+(e.key==='ArrowUp'?-1:1)];if(next)moveItem(id,next.id)}
function startReorder(e,id){
 if(e.button!==0||e.isPrimary===false||busy||reorderGesture||!items.some(i=>i.id===id&&!i.done))return;
 e.preventDefault();
 const handle=e.currentTarget,row=handle.closest('.item'),pointer=e.pointerId;
 $('items').querySelectorAll('.item').forEach(r=>r.getAnimations().forEach(a=>a.cancel()));
 const scroller=contentScroller();
 const initial=row.getBoundingClientRect(),startY=e.clientY,startScroll=scroller.scrollTop;
 let lastY=startY,target=id,frame=null,ended=false;
 const block=event=>event.preventDefault();
 window.getSelection()?.removeAllRanges();
 document.documentElement.classList.add('is-reordering');row.classList.add('dragging');
 handle.setAttribute('aria-pressed','true');handle.setPointerCapture(pointer);
 const box=$('items'),rows=[...box.querySelectorAll('.item:not(.done)')],from=rows.indexOf(row);
 const rects=rows.map(r=>r.getBoundingClientRect()),h=initial.height;
 let slot=from;
 rows.forEach(r=>{if(r!==row)r.classList.add('sliding')});
 const paint=()=>{
  const dy=Math.max(rects[0].top-initial.top,Math.min(rects.at(-1).bottom-initial.bottom,lastY-startY+scroller.scrollTop-startScroll));
  row.style.setProperty('--reorder-y',dy+'px');
  let next=from;
  for(let k=from-1;k>=0;k--){
   if(initial.top+dy>rects[k].bottom-rects[k].height*(slot<=k ? .28 : .4))break;
   next=k;
  }
  for(let k=from+1;k<rows.length;k++){
   if(initial.bottom+dy<rects[k].top+rects[k].height*(slot>=k ? .28 : .4))break;
   next=k;
  }
  if(next===slot)return;
  slot=next;target=rows[slot].dataset.id;
  rows.forEach((r,k)=>{
   if(k!==from)r.style.transform='translate3d(0,'+(k>=slot&&k<from?h:k<=slot&&k>from?-h:0)+'px,0)';
  });
 };
 const move=event=>{if(event.pointerId!==pointer)return;if(event.cancelable)event.preventDefault();lastY=event.clientY;paint()};
 const tick=()=>{
  if(ended)return;
  const top=Math.max(0,document.querySelector('header')?.getBoundingClientRect().bottom||0)+40;
  const bottom=Math.min(window.innerHeight,bottomNav.getBoundingClientRect().top||window.innerHeight)-40;
  const scroll=lastY<top?-7:lastY>bottom?7:0;
  if(scroll&&Math.abs(lastY-startY)>4){scroller.scrollTop+=scroll;paint();}
  frame=requestAnimationFrame(tick);
 };
 const finish=event=>{
  if(ended||event&&event.pointerId!==pointer)return;ended=true;cancelAnimationFrame(frame);
  const commit=event?.type==='pointerup'&&target!==id&&row.isConnected;
  handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',finish);handle.removeEventListener('pointercancel',finish);handle.removeEventListener('lostpointercapture',finish);
  window.removeEventListener('blur',cancel);document.removeEventListener('visibilitychange',visibility);
  document.removeEventListener('selectstart',block,true);document.removeEventListener('contextmenu',block,true);document.removeEventListener('dragstart',block,true);
  if(handle.hasPointerCapture(pointer))handle.releasePointerCapture(pointer);
  const before=new Map(rows.map(r=>[r.dataset.id,r.getBoundingClientRect().top]));
  document.documentElement.classList.remove('is-reordering');
  rows.forEach(r=>{r.classList.remove('dragging','sliding');r.style.removeProperty('transform');r.style.removeProperty('--reorder-y')});
  handle.setAttribute('aria-pressed','false');reorderGesture=null;
  if(commit){
   const dest=rows[slot];
   if(slot>from)dest.after(row);else dest.before(row);
   moveItem(id,target);
  }
  
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
   box.querySelectorAll('.item:not(.done)').forEach(r=>{
    const distance=before.get(r.dataset.id)-r.getBoundingClientRect().top;
    if(Math.abs(distance)>.5)r.animate([{transform:'translateY('+distance+'px)'},{transform:'translateY(0)'}],{duration:165,easing:'cubic-bezier(.2,.8,.25,1)'});
   });
  }
 };
 const cancel=()=>finish(),visibility=()=>{if(document.visibilityState==='hidden')cancel()};
 reorderGesture={cancel};
 handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);handle.addEventListener('lostpointercapture',finish);
 window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',visibility);
 document.addEventListener('selectstart',block,true);document.addEventListener('contextmenu',block,true);document.addEventListener('dragstart',block,true);
 frame=requestAnimationFrame(tick);
}

let presenceGeneration=0,presenceSignature='';
function startPresence(){
 const l=current();const relevant=members.filter(m=>m.list_id===selected).map(m=>m.user_id);
 const target=user&&view==='lists'&&!passwordMode&&l&&document.visibilityState==='visible'?selected:null;
 const signature=target?[target,user.id,l.owner_id,...relevant.sort()].join(':'):'';
 if(signature===presenceSignature&&(!target||channel)){presencePaint?.();return;}
 presenceSignature=signature;presencePaint=null;const generation=++presenceGeneration;const old=channel;channel=null;
 const container=document.querySelector('.presence');container.innerHTML='';
 if(old)sb.removeChannel(old).catch(()=>{});
 if(!target)return;
 const owner=l.owner_id;const permitted=new Set([owner,...relevant]);const local=sb.channel('mylist-presence:'+target,{config:{presence:{key:user.id}}});channel=local;
 const paint=()=>{
  if(generation!==presenceGeneration||channel!==local)return;
  container.innerHTML=Object.entries(local.presenceState()).filter(([id,states])=>permitted.has(id)&&states.some(s=>s.online)).map(([id])=>{
   const a=accounts.find(a=>a.user_id===id),profile=profiles.find(p=>p.user_id===id);const name=profile?.alias||a?.email||(id===user.id?user.email:'Membru');const initial=avatarInitial(name),color=avatarColor(profile?.color);
   return `<button type="button" class="presence-avatar avatar-${color}" title="${esc(name)} · în această listă" aria-label="${esc(name)} · activ în această listă" onclick="toast(this.title)">${esc(initial)}</button>`;
  }).join('');
 };
 presencePaint=paint;local.on('presence',{event:'sync'},paint);
 local.subscribe(async state=>{
  if(generation!==presenceGeneration||channel!==local)return;
  if(state==='SUBSCRIBED'&&document.visibilityState==='visible')await local.track({online:true});
 });
}
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden')dismissKeyboard();
 else if(document.visibilityState==='visible')load();
 startPresence();
});
window.addEventListener('pageshow',event=>{if(event.persisted)dismissKeyboard()});
window.addEventListener('online',()=>load(true).catch(handleError));window.addEventListener('offline',()=>{synced=false;status('Fără conexiune')});
document.addEventListener('input',e=>{const f=e.target;if(f.tagName==='INPUT'&&(!f.type||f.type==='text')){const n=cap(f.value);if(n!==f.value){const p=f.selectionStart;f.value=n;f.setSelectionRange(p,p)}}});
sb.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'){passwordSetupRequired=true;setTimeout(()=>startSession(session),0)}else if(event==='SIGNED_OUT')startSession(null);else if(event==='SIGNED_IN'||event==='INITIAL_SESSION')setTimeout(()=>startSession(session),0)});

function listIcon(l){const name=l.name.toLowerCase();const key=l.store||(/lidl/.test(name)?'lidl':/kaufl/.test(name)?'kaufland':/penny/.test(name)?'penny':/atac|auchan/.test(name)?'atac':/doi pa|2 pa/.test(name)?'doi':/pia/.test(name)?'market':/drume/.test(name)?'hike':'custom');const marks={atac:'ATAC',lidl:'LIDL',kaufland:'K',penny:'PENNY',doi:'La Doi<br>Pași',market:'<svg viewBox="0 0 24 24"><path d="M3 10h18l-2-6H5zM5 10v10h14V10M9 20v-6h6v6M3 10c0 3 3 3 4 0 1 3 4 3 5 0 1 3 4 3 5 0 1 3 4 3 4 0"/></svg>',hike:'<svg viewBox="0 0 24 24"><path d="m2 20 7-15 4 8 3-5 6 12zM7 10l2 2 2-2M13 14l3 2 2-2"/></svg>'};return `<span class="store-mark mark-${key}">${marks[key]||esc(l.name.trim().charAt(0).toLocaleUpperCase('ro'))}</span>`}
let refreshing=false,pullStart=null,pullDistance=0,pullTracking=false;

const APP_VERSION='2.5.0';
function newerAppVersion(version){if(!/^\d+\.\d+\.\d+$/.test(version||''))return false;const a=version.split('.').map(Number),b=APP_VERSION.split('.').map(Number);for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]>b[i]}return false}
function restoreRefreshState(){try{const raw=sessionStorage.getItem('mylist-refresh-state');sessionStorage.removeItem('mylist-refresh-state');if(!raw)return;const state=JSON.parse(raw);if(state.userId!==user.id||Date.now()-state.savedAt>120000)return;if(['home','lists','add-list','history','settings'].includes(state.view))view=state.view;if(typeof state.selected==='string')selected=state.selected;hideDone=!!state.hideDone}catch{}}
let latestVersion=null,versionRequest=null,lastVersionCheck=0,versionStatus='Se verifică versiunea…';
function showVersion(message){
 versionStatus=message;
 $('updateNotice').hidden=!latestVersion;
 $('updateText').textContent=latestVersion?'MyList v'+latestVersion+' este disponibil.':'';
 if($('updateStatus'))$('updateStatus').textContent=message;
 if($('applyUpdate'))$('applyUpdate').hidden=!latestVersion;
}
async function requestVersion(){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);
 try{
  const url=new URL(location.href);url.hash='';url.searchParams.set('_updateCheck',Date.now());
  const response=await fetch(url.href,{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error();
  const html=new DOMParser().parseFromString(await response.text(),'text/html'),script=[...html.scripts].find(s=>{try{return new URL(s.getAttribute('src')||'',url).pathname.endsWith('/app.js')}catch{return false}});
  const version=script?new URL(script.getAttribute('src'),url).searchParams.get('v'):null;
  if(!/^\d+\.\d+\.\d+$/.test(version||''))throw Error();
  latestVersion=newerAppVersion(version)?version:null;
  showVersion(latestVersion?'MyList v'+version+' este disponibil.':'Aplicația este la zi · v'+APP_VERSION);
  return latestVersion;
 }catch{showVersion('Nu am putut verifica versiunea. Încearcă din nou.');return null}
 finally{clearTimeout(timeout)}
}
function checkVersion(force=false){
 if(!user||passwordMode||location.hash||$('main').hidden)return;
 if(versionRequest)return versionRequest;
 if(!force&&Date.now()-lastVersionCheck<60000)return;
 lastVersionCheck=Date.now();
 showVersion('Se verifică versiunea…');
 versionRequest=requestVersion().finally(()=>{versionRequest=null});
 return versionRequest;
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()});
window.addEventListener('online',()=>checkVersion(true));
setInterval(()=>{if(!document.hidden)checkVersion()},300000);
async function updateAppIfAvailable(){
 const uid=user.id,version=await checkVersion(true);
 if(!user||uid!==user.id||busy||profileSaving||modal.open||passwordMode||$('main').hidden)return true;
 if(!version){
  if(latestVersion){toast(versionStatus);return true}
  return false;
 }
 if((profileDraft||(!newListForm.hidden&&newListName.value.trim())||$('quick').value.trim()||$('quickAmount').value!=='1')&&!confirm('Ai modificări nesalvate. Renunți la ele și actualizezi aplicația?'))return true;
  try{sessionStorage.setItem('mylist-refresh-state',JSON.stringify({userId:user.id,view,selected,hideDone,savedAt:Date.now()}))}catch{}
  const target=new URL(location.href);target.searchParams.set('_app',version);target.searchParams.set('_reload',Date.now());target.searchParams.delete('_updateCheck');
  $('refreshIndicator').textContent='Se încarcă noua versiune…';location.replace(target.href);return true;
}

async function refreshData(){
 if(refreshing)return;
 if(busy){toast('Așteaptă finalizarea salvării');return}
 if(!navigator.onLine){toast('Fără conexiune');return}
 if(!user)return;
 refreshing=true;const indicator=$('refreshIndicator');indicator.textContent='Se actualizează…';indicator.classList.add('visible','loading');
 document.querySelectorAll('.refresh-button').forEach(b=>b.disabled=true);
 const scroller=contentScroller(),scrollTop=scroller.scrollTop;
 try{if(await updateAppIfAvailable())return;await load(true);scroller.scrollTop=scrollTop;toast('Actualizat',true)}
 catch(e){handleError(e)}
 finally{refreshing=false;indicator.classList.remove('visible','loading');document.querySelectorAll('.refresh-button').forEach(b=>b.disabled=false)}
}
document.addEventListener('touchstart',e=>{
 pullStart=null;pullDistance=0;pullTracking=false;
 if(!user||refreshing||busy||modal.open||!shell.contains(e.target)||e.touches.length!==1)return;
 const scroller=contentScroller();
 if(scroller.scrollTop>1)return;
 if(e.target.closest('input,select,textarea,button,dialog,.cards,.drag-handle,.item.done'))return;
 pullStart={x:e.touches[0].clientX,y:e.touches[0].clientY,scroller};
},{passive:true});
document.addEventListener('touchmove',e=>{
 if(!pullStart||e.touches.length!==1)return;
 const dx=e.touches[0].clientX-pullStart.x,dy=e.touches[0].clientY-pullStart.y;
 if(dy<0||Math.abs(dx)>Math.abs(dy)){pullStart=null;return}
 if(pullStart.scroller.scrollTop>1){pullStart=null;return}
 if(dy>12){pullTracking=true;pullDistance=dy;if(e.cancelable)e.preventDefault();const indicator=$('refreshIndicator');indicator.classList.add('visible');indicator.textContent=dy>=80?'Eliberează pentru actualizare':'Trage în jos pentru actualizare'}
},{passive:false});
document.addEventListener('touchend',()=>{
 const ready=pullTracking&&pullDistance>=80;
 pullStart=null;pullDistance=0;pullTracking=false;
 if(!refreshing)$('refreshIndicator').classList.remove('visible');
 if(ready)refreshData();
},{passive:true});
document.addEventListener('touchcancel',()=>{pullStart=null;pullDistance=0;pullTracking=false;if(!refreshing)$('refreshIndicator').classList.remove('visible')},{passive:true});

function showPasswordSetup(forcePassword=false){if(!user)return;if(forcePassword)passwordSetupRequired=true;passwordMode=true;startPresence();document.body.dataset.view='auth';$('main').hidden=true;$('loginPanel').hidden=true;$('passwordPanel').hidden=false;const needsAlias=!ownProfile().alias?.trim();$('setupAliasField').hidden=!needsAlias;$('setupAlias').required=needsAlias;$('setupPasswordFields').hidden=!passwordSetupRequired;for(const id of ['newPassword','confirmPassword'])$(id).required=passwordSetupRequired;$('setupTitle').textContent=passwordSetupRequired?'Configurează contul':'Alege aliasul tău';$('setupDescription').textContent='Aliasul apare în MyList. Conectarea rămâne cu e-mail și parolă.';$('passwordSetupMessage').textContent='';}
async function savePassword(e){e.preventDefault();const uid=user?.id;if(!uid)return;const needsAlias=!$('setupAliasField').hidden,needsPassword=passwordSetupRequired,alias=$('setupAlias').value.trim(),password=$('newPassword').value,confirm=$('confirmPassword').value,message=$('passwordSetupMessage'),button=e.target.querySelector('button[type="submit"]');if(needsAlias&&(!alias||Array.from(alias).length>30)){message.textContent='Completează un alias de maximum 30 de caractere.';return}if(needsPassword&&password!==confirm){message.textContent='Parolele nu coincid.';return}if(needsPassword&&password.length<8){message.textContent='Folosește cel puțin 8 caractere.';return}button.disabled=true;message.textContent='Se salvează…';let stage='alias';try{if(needsAlias){const {error}=await sb.from('mylist_profiles').upsert({user_id:uid,alias,color:avatarColor(ownProfile().color)},{onConflict:'user_id'});if(error)throw error;if(user?.id!==uid)throw Error('Sesiune schimbată');const existing=profiles.find(p=>p.user_id===uid);if(existing)existing.alias=alias;else profiles.push({user_id:user.id,alias,color:'blue'});profileDraft=null;}stage='password';if(user?.id!==uid)throw Error('Sesiune schimbată');if(needsPassword){const {error}=await sb.auth.updateUser({password});if(error)throw error;}passwordSetupRequired=false;try{sessionStorage.removeItem('mylist-password-setup')}catch{}$('newPassword').value='';$('confirmPassword').value='';$('setupAlias').value='';passwordMode=false;$('passwordPanel').hidden=true;$('main').hidden=false;render();toast('Contul a fost configurat',true)}catch(e){message.textContent=stage==='alias'?'Aliasul nu a putut fi salvat. Verifică conexiunea și reîncearcă.':e.code==='same_password'?'Alege o parolă diferită de cea curentă.':e.code==='weak_password'?'Parola este prea slabă. Folosește o combinație mai complexă.':'Parola nu a putut fi salvată. Verifică sesiunea și încearcă din nou.'}finally{button.disabled=false}}


const avatarColors=[['blue','Albastru'],['purple','Violet'],['pink','Roz'],['teal','Verde petrol'],['orange','Portocaliu'],['cyan','Turcoaz'],['gold','Auriu'],['red','Roșu'],['slate','Gri-albăstrui']];
function avatarColor(value){return avatarColors.some(([key])=>key===value)?value:'blue'}
function avatarInitial(name){return Array.from(String(name||'M').trim())[0]?.toLocaleUpperCase('ro')||'M'}
function ownProfile(){return profileDraft||profiles.find(p=>p.user_id===user?.id)||{alias:'',color:'blue'}}
function profileIdentity(alias){const name=String(alias||'').trim();return name?name+' • '+user.email:user.email}
function profileSettings(){const p=ownProfile(),name=p.alias||user.email;return `<div class="settings-section"><h3>Profilul meu</h3><form id="profileForm" class="profile-form" onsubmit="saveProfile(event)"><div class="profile-preview"><span id="profileAvatar" class="presence-avatar avatar-${avatarColor(p.color)}" aria-hidden="true">${esc(avatarInitial(name))}</span><span id="profilePreviewName">${esc(profileIdentity(p.alias))}</span></div><input id="profileAlias" aria-label="Alias" type="text" maxlength="30" required autocomplete="nickname" autocapitalize="words" placeholder="Modifică aliasul: ex. Maria" value="${esc(p.alias)}" oninput="updateProfilePreview()"><fieldset class="avatar-picker"><legend>Culoarea pictogramei</legend><div class="avatar-colors" role="radiogroup" aria-label="Culoarea pictogramei">${avatarColors.map(([key,label])=>`<button type="button" role="radio" class="avatar-swatch avatar-${key}" aria-label="${label}" aria-checked="${avatarColor(p.color)===key}" title="${label}" onclick="chooseAvatarColor('${key}')"><span aria-hidden="true">${avatarColor(p.color)===key?'✓':''}</span></button>`).join('')}</div></fieldset><button class="primary" type="submit" ${profileSaving?'disabled':''}>Salvează profilul</button></form></div>`}
function updateProfilePreview(){const input=$('profileAlias');if(!input)return;const p=ownProfile();profileDraft={alias:input.value,color:avatarColor(p.color)};const name=input.value.trim()||user.email;$('profileAvatar').textContent=avatarInitial(name);$('profilePreviewName').textContent=profileIdentity(input.value)}
function chooseAvatarColor(color){if(!avatarColors.some(([key])=>key===color))return;profileDraft={alias:$('profileAlias').value,color};$('profileAvatar').className='presence-avatar avatar-'+color;document.querySelectorAll('.avatar-swatch').forEach((b,i)=>{const active=avatarColors[i][0]===color;b.setAttribute('aria-checked',String(active));b.querySelector('span').textContent=active?'✓':''})}
async function saveProfile(e){e.preventDefault();if(profileSaving||!user)return;const alias=$('profileAlias').value.trim();if(!alias||Array.from(alias).length>30){toast('Completează un alias de maximum 30 de caractere');return}const uid=user.id,color=avatarColor(ownProfile().color),button=e.target.querySelector('button[type="submit"]');profileSaving=true;button.disabled=true;try{const {error}=await sb.from('mylist_profiles').upsert({user_id:uid,alias,color},{onConflict:'user_id'});if(error)throw error;if(user?.id!==uid)return;profileDraft=null;await load(true);toast('Profil salvat',true)}catch(e){handleError(e)}finally{profileSaving=false;button.disabled=false;const currentButton=$('profileForm')?.querySelector('button[type="submit"]');if(currentButton)currentButton.disabled=false}}


function listAccessPeople(l){return [...new Set([l.owner_id,...members.filter(m=>m.list_id===l.id).map(m=>m.user_id)])].map(uid=>{const a=accounts.find(a=>a.user_id===uid),p=profiles.find(p=>p.user_id===uid);return {uid,alias:p?.alias||'',email:a?.email||(uid===user?.id?user.email:''),color:avatarColor(p?.color),owner:uid===l.owner_id}})}
function showListAccess(id){const l=lists.find(l=>l.id===id);if(!l)return;const people=listAccessPeople(l);openModal(`<h2>Acces la listă</h2><p>${esc(l.name)}</p>${!shared(l)?'<p>Lista este personală, vizibilă numai pentru tine.</p>':''}<ul class="access-people">${people.map(p=>`<li><span class="presence-avatar avatar-${p.color}" aria-hidden="true">${esc(avatarInitial(p.alias||p.email||'Membru'))}</span><div class="access-person"><strong>${esc(p.alias||p.email||'Membru')}${p.uid===user.id?' <small>· Tu</small>':''}</strong>${p.alias&&p.email?`<span>${esc(p.email)}</span>`:''}<small>${p.owner?'Proprietar':'Membru cu acces'}</small></div></li>`).join('')}</ul>`)}

function listVisibilityIcon(l){const isShared=shared(l),label=isShared?'Listă partajată':'Listă personală';return `<span class="list-visibility" role="img" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${isShared?'<circle cx="9" cy="7" r="3.5"/><path d="M2.5 21v-2.5a6.5 6.5 0 0 1 13 0V21z"/><circle cx="18" cy="9" r="2.7"/><path d="M18 15a5 5 0 0 1 4 4.9V21h-4"/>':'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2z"/>'}</svg></span>`}
