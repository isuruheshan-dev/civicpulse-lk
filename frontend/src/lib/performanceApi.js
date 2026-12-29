import {apiFetch} from './session.js';
const origin=(import.meta.env.VITE_API_ORIGIN||'http://localhost:5000').replace(/\/$/,'');
export async function performanceRequest(path='',body){const headers={Authorization:`Bearer ${localStorage.getItem('token')}`};if(body)headers['Content-Type']='application/json';const res=await apiFetch(`${origin}/api/performance${path}`,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.message||'Performance request failed');return data;}
