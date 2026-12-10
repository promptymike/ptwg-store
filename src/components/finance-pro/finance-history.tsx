"use client";
import {useState} from "react";
import {financeSchema,type FinanceData} from "@/lib/finance-pro/model";
export function FinanceHistory({onRestore}:{onRestore:(data:FinanceData)=>void}){
  const [items,setItems]=useState<{revision:number;created_at:string}[]>([]);const [loaded,setLoaded]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function get(revision?:number){setBusy(true);setError('');try{const r=await fetch(`/api/finance-pro/history${revision===undefined?'':`?revision=${revision}`}`);const b=await r.json();if(!r.ok)throw new Error(b.error);if(revision===undefined){setItems(b.items);setLoaded(true);}else onRestore(financeSchema.parse(b.data));}catch(e){setError(e instanceof Error?e.message:'Nie udało się odczytać kopii.');}finally{setBusy(false);}}
  return <section className="fp-panel"><h2>Historia kopii</h2><p>Ostatnie 20 zapisów na koncie. Przed przywróceniem potwierdzisz zastąpienie bieżącego budżetu.</p><button className="fp-button" disabled={busy} onClick={()=>void get()}>Pokaż zapisane kopie</button>{loaded&&!items.length?<p>Historia pojawi się po kolejnych zmianach budżetu.</p>:null}{items.map(item=><div className="fp-goal-caption" key={item.revision}><span>{new Date(item.created_at).toLocaleString('pl-PL')} · zapis {item.revision}</span><button className="fp-text-button" disabled={busy} onClick={()=>void get(item.revision)}>Przywróć kopię</button></div>)}{error?<p role="alert">{error}</p>:null}</section>;
}
