import {useState} from 'react';
import {useApp} from '../../context/AppContext';
import {ArrowLeft,LockKeyhole} from 'lucide-react';

export function LoginScreen(){
  const {login}=useApp();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [setup,setSetup]=useState(false);
  async function submit(e){
    e.preventDefault();
    const fields=new FormData(e.currentTarget);
    setBusy(true);setError('');
    try {
      const result=await login(fields.get('email'),fields.get('password'),fields.get('next'));
      if(result.setup){
        if(setup) setError('اختر كلمة مرور جديدة مختلفة من 8 محارف على الأقل');
        setSetup(true);
      }
    } catch(err){setError(err.message)}
    finally{setBusy(false)}
  }
  return <section className="entry">
    <form onSubmit={submit} className="paper">
      <img src="./app-icon.png" alt="London T-Shirt" width="105" className="mx-auto"/>
      <h1 dir="ltr">LONDON S T-SHIRT</h1>
      <h2><LockKeyhole size={18}/> {setup?'حماية حساب المالك':'تسجيل الدخول'}</h2>
      <label>اسم المستخدم أو البريد<input name="email" dir="ltr" required autoComplete="username"/></label>
      <label>كلمة المرور<input name="password" dir="ltr" required type="password" autoComplete="current-password"/></label>
      {setup&&<label>استبدل كلمة المرور الافتراضية بكلمة جديدة<input autoFocus name="next" type="password" minLength="8" required autoComplete="new-password"/></label>}
      <p role="alert">{error}</p>
      <button disabled={busy} className="primary">{busy?'جارٍ التحقق…':setup?'حفظ ودخول':'دخول'} <ArrowLeft size={18}/></button>
    </form>
  </section>
}
