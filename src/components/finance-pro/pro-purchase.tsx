"use client";
import {useState} from "react";
import Link from "next/link";
export function ProPurchase({loggedIn,active,hasAccount,enabled}:{loggedIn:boolean;active:boolean;hasAccount:boolean;enabled:boolean}){
  const [accepted,setAccepted]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function action(path:string){setBusy(true);setError('');try{const r=await fetch(`/api/finance-pro/${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acceptRecurring:accepted})});const b=await r.json();if(!r.ok)throw new Error(b.error);if(b.url)window.location.assign(b.url);else if(b.active)window.location.assign('/pro/finanse');else setError('Płatność nie została jeszcze potwierdzona. Spróbuj ponownie za chwilę.');}catch(e){setError(e instanceof Error?e.message:'Spróbuj ponownie.');}finally{setBusy(false);}}
  return <div className="pro-buy">{active?<Link href="/pro/finanse">Otwórz mój planer Pro →</Link>:<><strong>Finanse Pro · 29,99 zł miesięcznie</strong><p>Jeden budżet na Twoim koncie, zapis na telefonie i komputerze, cele, rachunki oraz 150 pytań AI w miesiącu kalendarzowym. Bez dopłat za przekroczenie limitu.</p>{!loggedIn?<Link href="/logowanie?next=%2Ffinanse-pro">Zaloguj się, aby aktywować Pro</Link>:enabled?<><label><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>Wybieram abonament 29,99 zł miesięcznie, odnawiany do anulowania. Mogę anulować przed kolejnym odnowieniem; dostęp pozostaje do końca opłaconego okresu.</span></label><button disabled={!accepted||busy} onClick={()=>void action('checkout')}>Przejdź do płatności — 29,99 zł / mies.</button></>:<p>Trwa uruchamianie sprzedaży. Demo jest już dostępne bez opłat.</p>}</>}
    <Link href="/pro/finanse/demo">Sprawdź bezpłatne demo</Link>
    {loggedIn?<button disabled={busy} onClick={()=>void action('subscription')}>Sprawdź status mojej płatności</button>:null}
    {hasAccount?<><button disabled={busy} onClick={()=>void action('portal')}>Zarządzaj abonamentem i płatnościami</button><Link href="/pro/finanse">Przejrzyj lub pobierz moje dane</Link></>:null}
    {error?<p role="alert">{error}</p>:null}<p><Link href="/regulamin">Regulamin</Link> · <Link href="/polityka-prywatnosci">Prywatność</Link></p>
  </div>;
}
