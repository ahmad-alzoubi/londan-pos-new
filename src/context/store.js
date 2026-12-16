export const STORAGE_KEY='londan_pos_data_v1';
const arrays=['products','categories','partners','partnerWithdrawals','customers','suppliers','expenses','invoices','suspendedOrders'];
export function validate(data) {
  if (!Array.isArray(data?.products) || arrays.some(k=>k in data && !Array.isArray(data[k])))
    throw Error('صيغة بيانات غير مدعومة');
  return data;
}
export function loadStore() {
  try {
    const raw=localStorage.getItem(STORAGE_KEY);
    if (raw===null) return {data:{},raw};
    const data=validate(JSON.parse(raw));
    if (window.electronAPI?.isElectron) {
      if (!window.electronAPI.backupStore(raw)) throw Error();
    } else if (!localStorage.getItem(STORAGE_KEY+'_before_1_1')) {
      localStorage.setItem(STORAGE_KEY+'_before_1_1',raw);
    }
    return {data,raw};
  } catch {
    return {data:{},error:'تعذّرت قراءة البيانات أو حفظ النسخة الاحتياطية. توقف التشغيل لحماية السجل الأصلي. تحقق من المساحة وأعد المحاولة.'};
  }
}
