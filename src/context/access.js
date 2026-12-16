import { useState } from 'react';

export const roles = {admin:'المالك', manager:'مدير', cashier:'كاشير', stock:'أمين مخزون'};
export const labels = {
  pos:'إنشاء وتعليق الفواتير', invoices:'سجل الفواتير', print:'طباعة الإيصال',
  cancel:'إرجاع وإلغاء الفواتير', customers:'العملاء وتحصيل الديون',
  inventory:'إدارة المخزون', profit:'التكاليف والأرباح والتقارير', expenses:'المصروفات', partners:'إدارة الشركاء والأرباح'
};
export const presets = {
  manager: Object.keys(labels), cashier:['pos','invoices','print'], stock:['inventory']
};
export function defaults(role) {
  return {role, grants:[...presets[role]], limit:role==='manager'?100:role==='cashier'?5:0};
}
export function permits(user, key) {
  if (!user?.enabled) return false;
  if (user.role==='admin') return true;
  if (['accounts','settings','sync'].includes(key)) return false;
  if (['dashboard','analytics'].includes(key)) key='profit';
  if (key==='partners' && !user.grants.includes('profit')) return false;
  return Object.hasOwn(labels,key) && user.grants.includes(key);
}

const USERS='londan_accounts_v2', OLD='londan_admin_creds', LOG='londan_activity_v2';
const read = key => JSON.parse(localStorage.getItem(key) ?? '[]');
const clean = email => email.trim().toLowerCase();
async function hash(password, salt=crypto.randomUUID()) {
  const bytes = text => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:600000,hash:'SHA-256'},key,256);
  return {salt,digest:btoa(String.fromCharCode(...new Uint8Array(bits)))};
}
const publicUser = ({digest,salt,...info}) => info;

export function useAccess(notify) {
  const [users,setUsers] = useState(()=>read(USERS).map(publicUser));
  const [activity,setActivity] = useState(()=>read(LOG));
  const [id,setId] = useState(null);
  const currentUser=users.find(u=>u.id===id && u.enabled);
  const can=key=>permits(currentUser,key);
  function record(action, user=currentUser) {
    try {
      const entries=[{time:Date.now(),name:user.name,login:user.email,action},...read(LOG)].slice(0,500);
      localStorage.setItem(LOG,JSON.stringify(entries));
      setActivity(entries);
    } catch { notify('تعذّر حفظ سجل النشاط','error'); }
  }
  function commit(list) {
    localStorage.setItem(USERS,JSON.stringify(list));
    setUsers(list.map(publicUser));
  }
  async function authenticate(email,password,newPassword) {
    const list=read(USERS);
    const login=clean(email);
    const matches=u=>clean(u.email)===login || (login==='admin' && u.role==='admin');
    const invalid='اسم المستخدم أو كلمة المرور غير صحيحة أو الحساب موقوف';
    let user=list.find(matches);
    if (!localStorage.getItem(USERS)) {
      const legacy=JSON.parse(localStorage.getItem(OLD) || 'null') ||
        {email:'admin@londan.com',password:'admin123',name:'مالك المتجر'};
      if (!matches({...legacy,role:'admin'}) || legacy.password!==password.trim()) throw Error(invalid);
      if (legacy.password==='admin123' && (!newPassword || newPassword.trim().length<8 || newPassword==='admin123'))
        return {setup:true};
      user={id:'owner',role:'admin',enabled:true,limit:100,name:legacy.name,email:legacy.email,
        ...await hash(legacy.password==='admin123'?newPassword:legacy.password)};
      commit([user]);
    } else if (!user?.enabled || (await hash(password,user.salt)).digest!==user.digest) throw Error(invalid);
    localStorage.removeItem(OLD);
    localStorage.removeItem('londan_auth_user');
    setId(user.id);
    record('تسجيل دخول',user);
    return {tab:['pos','inventory','invoices','customers','dashboard','expenses'].find(k=>permits(user,k))};
  }
  async function saveAccount(data,password) {
    if (!can('accounts')) throw Error('غير مصرح');
    const list=read(USERS);
    const old=list.find(u=>u.id===data.id);
    const owner=old?.role==='admin';
    const email=clean(data.email),name=data.name.trim();
    if (!email || !name || (!owner && email==='admin') || list.some(u=>u.id!==data.id && clean(u.email)===email))
      throw Error('أدخل اسماً واسم مستخدم فريداً');
    if ((!old || password) && (password.trim().length<8 || password==='admin123')) throw Error('اختر كلمة مرور جديدة من 8 محارف على الأقل');
    const next={...old,id:old?.id || crypto.randomUUID(),name,email};
    if (!owner) {
      if (!Object.hasOwn(presets,data.role)) throw Error('الدور غير صالح');
      Object.assign(next,{role:data.role,enabled:data.enabled,grants:data.grants.filter(k=>Object.hasOwn(labels,k)),limit:Number(data.limit)});
      if (!(next.limit>=0 && next.limit<=100)) throw Error('نسبة الخصم من 0 إلى 100');
      if (!next.grants.some(k=>['pos','invoices','inventory','profit','customers','expenses'].includes(k))) throw Error('اختر شاشة واحدة على الأقل');
    }
    if (password) Object.assign(next,await hash(password));
    commit(old?list.map(u=>u.id===old.id?next:u):[...list,next]);
    record((old?'تعديل حساب ':'إضافة حساب ')+name);
    notify('تم حفظ الحساب','success');
    return next.id;
  }
  return {currentUser,can,authenticate,record,saveAccount,users,activity,signOut:()=>{record('تسجيل خروج');setId(null)}};
}
