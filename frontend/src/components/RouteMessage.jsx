import {Link} from 'react-router-dom';
export function RouteMessage({title,detail,action,loading=false}){
 return <main className="cp-route-message" role={loading?'status':undefined}><h1>{title}</h1><p>{detail}</p>{action||(!loading&&<Link className="civic-btn civic-btn-primary" to="/dashboard">Return to dashboard</Link>)}</main>;
}
