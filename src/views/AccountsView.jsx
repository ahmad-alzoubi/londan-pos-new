import {useState} from 'react';
import {Plus,Check} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {defaults,roles,labels,presets} from '../context/access';

const fresh=()=>({...defaults('cashier'),email:'',name:'',enabled:true});
export function AccountsView(){
  const {users,activity}=useApp();
  const [selected,select]=useState(users[1]?.id||users[0].id);
  const [tab,show]=useState('الحسابات');
  const [query,search]=useState('');
  const user=users.find(u=>u.id===selected);
  return <section className="accounts overflow-auto">
    <div className="flex items-center gap-5 mb-5">
      {['الحسابات','الأدوار','سجل النشاط'].map(t=><button key={t} className="tab" aria-pressed={t===tab} onClick={()=>show(t)}>{t}</button>)}
      <button className="primary mr-auto" onClick={()=>{select(null);show('الحسابات');search('')}}><Plus size={18}/>إضافة حساب</button>
    </div>
    {tab==='الحسابات'?<div className="staff-grid">
      <section className="paper">
        <h2>الموظفون</h2>
        <input type="search" placeholder="بحث بالاسم أو المستخدم" value={query} onChange={e=>search(e.target.value)}/>
        {users.filter(u=>(u.name+' '+u.email).toLowerCase().includes(query.toLowerCase())).map(u=>
          <button className="employee" key={u.id} aria-pressed={u===user} onClick={()=>select(u.id)}>
            <span className="avatar">{u.name[0]}</span><div>{u.name}<small>{roles[u.role]} · {u.enabled?'نشط':'موقوف'}</small></div>
            {u===user&&<Check size={17} className="mr-auto"/>}
          </button>)}
      </section>
      <Editor key={selected||'new'} user={user} select={select}/>
    </div>:tab==='الأدوار'?<div className="grid grid-cols-2 gap-4">
      {Object.entries(roles).map(([id,name])=><div key={id} className="paper"><h2>{name}</h2>
        {id==='admin'?'كامل الصلاحيات وإدارة الحسابات والنسخ الاحتياطية':presets[id].map(k=>labels[k]).join('، ')+' • حد الخصم '+defaults(id).limit+'%'}
      </div>)}
    </div>:<div className="paper"><h2>آخر 500 عملية على هذا الجهاز</h2>
      {activity.map((a,i)=><div key={i} className="audit"><time>{new Date(a.time).toLocaleString('ar-SY')}</time><b>{a.name} ({a.login})</b>{a.action}</div>)}
    </div>}
  </section>
}

function Editor({user,select}){
  const {saveAccount,setActiveTab}=useApp();
  const [draft,set]=useState(user||fresh);
  const [error,report]=useState('');
  const [busy,pending]=useState(false);
  const update=patch=>set({...draft,...patch});
  if(draft.role==='admin')return <section className="paper"><h2>{draft.name}</h2>
    <p className="mb-5">المالك يملك كامل الصلاحيات. إدارة الحسابات والنسخ الاحتياطية محصورة به.</p>
    <button className="primary" onClick={()=>setActiveTab('settings')}>تعديل بيانات المالك</button></section>;
  async function submit(e){
    e.preventDefault();
    const form=e.currentTarget;
    pending(true);report('');
    try {
      const id=await saveAccount(draft,form.elements.secret.value);
      form.elements.secret.value='';
      select(id);
    } catch(err){report(err.message)}
    finally{pending(false)}
  }
  return <form className="paper" onSubmit={submit}>
    <div className="flex justify-between items-start">
      <h2>{draft.id?'صلاحيات '+draft.name:'حساب جديد'}</h2>
      <select aria-label="الدور" value={draft.role} onChange={e=>update(defaults(e.target.value))}>
        {Object.keys(presets).map(k=><option key={k} value={k}>{roles[k]}</option>)}
      </select>
    </div>
    <div className="grid grid-cols-3 gap-3">
      <label>الاسم<input required value={draft.name} onChange={e=>update({name:e.target.value})}/></label>
      <label>اسم المستخدم<input required value={draft.email} onChange={e=>update({email:e.target.value})}/></label>
      <label>كلمة المرور<input type="password" autoComplete="new-password" name="secret" minLength="8" required={!draft.id} placeholder={draft.id?'دون تغيير':'8 محارف على الأقل'}/></label>
    </div>
    <Switch label="الحساب نشط" checked={draft.enabled} change={enabled=>update({enabled})}/>
    {Object.entries(labels).map(([key,label])=><div key={key}>
      {key==='pos'&&<h3>المبيعات</h3>}{key==='inventory'&&<h3>الإدارة</h3>}
      <Switch label={label} checked={draft.grants.includes(key)} change={on=>{
        let grants=on?[...draft.grants,key]:draft.grants.filter(g=>g!==key);
        if(key==='partners'&&on&&!grants.includes('profit'))grants.push('profit');
        if(key==='profit'&&!on)grants=grants.filter(g=>g!=='partners');
        update({grants});
      }}/>
      {key==='pos'&&draft.grants.includes('pos')&&<label className="permission">حد الخصم (%)<input type="number" required min="0" max="100" step="0.01" value={draft.limit} onChange={e=>update({limit:e.target.value})}/></label>}
    </div>)}
    <p role="alert">{error}</p>
    <button className="primary mt-4" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ التغييرات'}</button>
  </form>
}
function Switch({label,checked,change}){
  return <label className="permission">{label}<input type="checkbox" role="switch" checked={checked} onChange={e=>change(e.target.checked)}/></label>
}
