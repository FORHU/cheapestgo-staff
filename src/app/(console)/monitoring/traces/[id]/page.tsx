import { Trace } from '@/features/monitoring/Diagnostics';

export default async function Page({params}:{params:Promise<{id:string}>}) { return <Trace id={(await params).id}/>; }
