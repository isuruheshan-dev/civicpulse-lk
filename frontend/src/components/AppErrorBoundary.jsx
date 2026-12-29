import {Component} from 'react';
import {RouteMessage} from './RouteMessage';
export default class AppErrorBoundary extends Component{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<RouteMessage title="Something went wrong" detail="Reload CivicPulse to recover your workspace." action={<button className="civic-btn civic-btn-primary" onClick={()=>window.location.reload()}>Reload page</button>}/>:this.props.children;}
}
