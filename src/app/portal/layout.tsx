import {redirect} from 'next/navigation';
import {getAuthSession} from '@/lib/auth/server';
import PortalShell from '@/components/portal/PortalShell';
export default async function PortalLayout({children}:{children:React.ReactNode}){
  const session=await getAuthSession();
  if(!session)redirect('/login?next=/portal');
  return <PortalShell session={session}>{children}</PortalShell>;
}
