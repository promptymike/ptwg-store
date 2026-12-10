import {proDB,proUser} from "@/lib/finance-pro/server";
export async function GET(request:Request){
  const user=await proUser();if(!user)return Response.json({error:"Zaloguj się."},{status:401});
  const revision=new URL(request.url).searchParams.get('revision');
  try{
    if(revision!==null){
      if(!/^\d+$/.test(revision))return Response.json({error:"Nieprawidłowa kopia."},{status:400});
      const {data,error}=await proDB().from('finance_pro_history').select('data,revision,created_at').eq('user_id',user.id).eq('revision',Number(revision)).maybeSingle();
      if(error)throw error;if(!data)return Response.json({error:"Nie znaleziono kopii."},{status:404});
      return Response.json(data,{headers:{'Cache-Control':'no-store'}});
    }
    const {data,error}=await proDB().from('finance_pro_history').select('revision,created_at').eq('user_id',user.id).order('revision',{ascending:false}).limit(20);
    if(error)throw error;return Response.json({items:data},{headers:{'Cache-Control':'no-store'}});
  }catch{return Response.json({error:"Nie udało się odczytać historii kopii."},{status:503});}
}
