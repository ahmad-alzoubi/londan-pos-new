import {Moon,Sun,PauseCircle,Plus,Cloud,Download} from 'lucide-react';
import {useApp} from '../../context/AppContext';
import {sections} from './Sidebar';

export function Header({onOpenSuspendedModal}){
  const {theme,toggleTheme,can,activeTab,isOnline,installPrompt,installPWA,suspendedOrders,
    cart,holdOrder,setActiveTab,isSyncing,syncWithSupabase,cashDrawer,currency,invoices}=useApp();
  const day=new Date().toISOString().slice(0,10);
  const sales=invoices.filter(i=>i.date?.startsWith(day)&&i.status!=='returned').reduce((a,i)=>a+i.total,0);
  return <header className="toolbar">
    <h1>{sections.find(([id])=>id===activeTab)?.[1]}</h1>
    <small>{isOnline?'متصل':'دون اتصال'}</small>
    {can('profit')&&<span className="hidden xl:block text-xs">مبيعات اليوم　{sales.toLocaleString()} {currency.symbol}　 •　 افتتاح الصندوق　{cashDrawer.openingBalance}</span>}
    <div className="flex-1"/>
    {installPrompt&&<button title="تثبيت" onClick={installPWA}><Download size={18}/></button>}
    {can('sync')&&<button title="مزامنة سحابية" disabled={isSyncing} onClick={syncWithSupabase}><Cloud size={18}/></button>}
    <button title="تبديل المظهر" onClick={toggleTheme}>{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
    {can('pos')&&<>
      <button onClick={onOpenSuspendedModal}><PauseCircle size={17}/>المعلقة ({suspendedOrders.length})</button>
      <button className="primary" onClick={()=>{if(cart.length)holdOrder();setActiveTab('pos')}}><Plus size={17}/>فاتورة جديدة</button>
    </>}
  </header>
}
