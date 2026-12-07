const BASE=process.env.NEXT_PUBLIC_API_URL||'http://localhost:4001/api/v1';
export async function api(path:string,options:RequestInit={},token?:string){
 const headers=new Headers(options.headers);headers.set('Content-Type','application/json');if(token)headers.set('Authorization',`Bearer ${token}`);
 const response=await fetch(`${BASE}${path}`,{...options,headers,cache:'no-store'});
 if(response.status===204)return null;
 const body=await response.json().catch(()=>({error:{message:'Invalid server response'}}));
 if(!response.ok)throw new Error(body?.error?.message||`Request failed (${response.status})`);
 return body;
}
