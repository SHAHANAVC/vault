/**
 * Server Component: Dedicated User Manual Page (/guide)
 *
 * Publicly accessible step-by-step onboarding guide and visual walkthrough.
 * Signed-in household members see their workspace navigation bar alongside the guide;
 * signed-out visitors see the public header with a prominent Top-Navbar Login button.
 */

import { cookies } from 'next/headers';
import { WelcomeGuideView } from '../../components/WelcomeGuideView';

export default async function GuidePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;

  return <WelcomeGuideView isAuthenticated={Boolean(token)} />;
}
