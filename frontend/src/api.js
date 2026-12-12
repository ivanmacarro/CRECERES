export async function post(path,data){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!r.ok)throw Error('Error '+r.status+': '+await r.text());
 return r.json();
}