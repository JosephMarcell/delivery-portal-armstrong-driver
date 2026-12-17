import { TripWorkspace } from '@/components/trip/trip-workspace';

interface TripPageProps {
  params: Promise<{ code: string }>;
}

export default async function TripPage({ params }: TripPageProps) {
  const { code } = await params;
  return <TripWorkspace rawCode={decodeURIComponent(code)} />;
}
