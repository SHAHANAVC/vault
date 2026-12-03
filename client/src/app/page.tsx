/**
 * Server Component: Home Entry (/)
 *
 * - For first-time or signed-out visitors: renders the interactive User Manual &
 *   Onboarding Guide with visual app screen previews and a prominent Top-Navbar Login button.
 * - For authenticated users (HTTP-only `token` cookie present): renders the live
 *   responsive Cash Flow Command Center.
 */

import { cookies } from 'next/headers';
import { DashboardHomeClient } from '../components/DashboardHomeClient';
import { WelcomeGuideView } from '../components/WelcomeGuideView';

export default async function HomePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;

  if (!token) {
    return <WelcomeGuideView isAuthenticated={false} />;
  }

  return <DashboardHomeClient />;
}
