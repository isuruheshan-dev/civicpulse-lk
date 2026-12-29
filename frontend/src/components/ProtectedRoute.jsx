import {useEffect,useState} from 'react';
import {Navigate} from 'react-router-dom';
import {API_ORIGIN,apiFetch,readUser} from '../lib/session';
import {RouteMessage} from './RouteMessage';

function SessionGate({children,roles,token}){
 const [result,setResult]=useState(null);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const c=new AbortController();
  apiFetch(API_ORIGIN+'/api/auth/me',{headers:{Authorization:'Bearer '+token},signal:c.signal})
   .then(async res=>{if(!res.ok)throw Error('Could not verify your session.');return res.json();})
   .then(({user})=>{if(c.signal.aborted)return;localStorage.setItem('user',JSON.stringify(user));setResult({user});})
   .catch(error=>{if(!c.signal.aborted)setResult({error:error.message});});
  return()=>c.abort();
 },[token,attempt]);
 if(!result)return <RouteMessage title="Checking your session…" detail="Please wait." loading/>;
 if(result.error)return <RouteMessage title="Connection unavailable" detail={result.error} action={<button className="civic-btn civic-btn-primary" onClick={()=>{setResult(null);setAttempt(n=>n+1);}}>Retry</button>}/>;
 if(roles&&!roles.includes(result.user.role))return <RouteMessage title="Access restricted" detail="Your account role cannot access this workspace."/>;
 return children;
}
export default function ProtectedRoute({children,roles}){
 const token=localStorage.getItem('token');
 if(!token||!readUser())return <Navigate to="/login" replace/>;
 return <SessionGate key={token} {...{children,roles,token}}/>;
}
