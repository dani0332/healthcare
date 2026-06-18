import { redirect } from 'next/navigation';

export default function LegacyNewProfilePage() {
  redirect('/profiles/new');
}
