import { CaregiverGuideOverview } from '@/components/caregiver-guide/caregiver-guide-overview';
import { ResourcesPageClient } from '@/components/caregiver-guide/resources-page-client';

export default function ResourcesPage() {
  return (
    <main className="w-full pb-12">
      <CaregiverGuideOverview />
      <section className="mt-12">
        <ResourcesPageClient />
      </section>
    </main>
  );
}
