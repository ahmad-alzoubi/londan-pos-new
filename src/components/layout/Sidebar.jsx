import {ShoppingBag,LayoutDashboard,Receipt,Shirt,Handshake,BarChart3,Contact2,WalletCards,Settings,ShieldCheck,LogOut} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {roles} from '../../context/access';

export const sections=[
  ['pos','نقطة البيع',ShoppingBag],['dashboard','نظرة عامة',LayoutDashboard],
  ['invoices','الفواتير',Receipt],['inventory','المخزون',Shirt],
  ['partners','الشركاء',Handshake],['analytics','التقارير',BarChart3],
  ['customers','العملاء والديون',Contact2],['expenses','المصروفات',WalletCards],
  ['accounts','الحسابات والصلاحيات',ShieldCheck],['settings','الإعدادات',Settings]
];
export function Sidebar(){
  const {currentUser,logout,activeTab,setActiveTab,can,cart}=useApp();
  return <aside className="rail">
    <div className="brand"><img src="./app-icon.png" width="80" alt="شعار لندن"/><strong dir="ltr">LONDON S T-SHIRT</strong></div>
    <nav>{sections.filter(([key])=>can(key)).map(([key,title,Icon])=>
      <button key={key} aria-current={key===activeTab?'page':undefined} onClick={()=>setActiveTab(key)}>
        <Icon size={19}/>{title}{key==='pos'&&!!cart.length&&<b>{cart.length}</b>}
      </button>)}</nav>
    <footer>
      <div><span className="avatar">{currentUser.name[0]}</span><div>{currentUser.name}<small>{roles[currentUser.role]}</small></div></div>
      <button onClick={logout}><LogOut size={17}/>تبديل الحساب</button>
    </footer>
  </aside>
}
