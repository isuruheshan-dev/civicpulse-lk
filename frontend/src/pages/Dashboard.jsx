import FinanceDashboard from './FinanceDashboard';
import AdminDashboard from './AdminDashboard';
import OfficerDashboard from './OfficerDashboard';
import CitizenDashboard from './CitizenDashboard';

export default function Dashboard() {
  let user;
  try { user=JSON.parse(localStorage.getItem('user')); } catch { user=null; }
  if(user?.role==='finance_officer') return <FinanceDashboard />;
  if(user?.role==='admin') return <AdminDashboard />;
  if(user?.role==='field_officer') return <OfficerDashboard />;
  return <CitizenDashboard user={user} />;
}
