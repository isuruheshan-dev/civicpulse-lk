export const API_ORIGIN=(import.meta.env?.VITE_API_ORIGIN||'http://localhost:5000').replace(/\/$/,'');
export function readUser(){try{return JSON.parse(localStorage.getItem('user'));}catch{return null;}}
export function clearSession(){localStorage.removeItem('token');localStorage.removeItem('user');}
function redirectToLogin(message){
 clearSession();
 sessionStorage.setItem('civicpulse-session-notice',message);
 window.location.replace('/login');
}
// Only authenticated first-party calls trigger session expiration. Public login
// and appeal 401 responses remain normal form errors.
export async function apiFetch(url,options={}){
 const response=await fetch(url,options);
 if(new Headers(options.headers).has('Authorization')){
   const sentToken=new Headers(options.headers).get('Authorization');
   if(sentToken===`Bearer ${localStorage.getItem('token')}`){
     let expired=response.status===401;
     if(response.status===403){
       const data=await response.clone().json().catch(()=>({}));
       expired=['ACCOUNT_BANNED','EMAIL_NOT_VERIFIED','SESSION_REVOKED'].includes(data.code);
     }
     if(expired)redirectToLogin('Your session is no longer valid. Please log in again.');
   }
 }
 return response;
}
let signingOut=false;
export async function signOut(){
 if(signingOut)return;
 signingOut=true;
 const token=localStorage.getItem('token');
 let message='Signed out of all sessions.';
 try{
   if(token){
     const response=await fetch(API_ORIGIN+'/api/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
     if(!response.ok&&response.status!==401)throw Error('Could not revoke sessions');
   }
 }catch{message='Signed out on this device only. The server could not confirm session revocation.';}
 finally{redirectToLogin(message);}
}
