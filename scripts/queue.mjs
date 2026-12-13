let pending=Promise.resolve();
export function queue(fn){
 const result=pending.then(fn);
 pending=result.catch(()=>{});
 return result;
}
