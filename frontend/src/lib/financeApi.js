import {apiFetch} from './session.js';
const origin=(import.meta.env.VITE_API_ORIGIN||'http://localhost:5000').replace(/\/$/,'');
export async function financeRequest(path='',{body,signal}={}){const headers={Authorization:`Bearer ${localStorage.getItem('token')}`};if(body&&!(body instanceof FormData))headers['Content-Type']='application/json';const res=await apiFetch(`${origin}/api/finance${path}`,{method:body?'POST':'GET',headers,body:body?(body instanceof FormData?body:JSON.stringify(body)):undefined,signal});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.message||'Finance request failed');return data;}
export const money=value=>`Rs. ${(Number(value??0)/100).toLocaleString('en-LK',{minimumFractionDigits:2,maximumFractionDigits:2})}`;
