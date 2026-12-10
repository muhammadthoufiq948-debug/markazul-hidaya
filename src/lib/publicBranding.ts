import { portalDocId } from '@/lib/defaults';
import { getCollection } from '@/lib/mongo';
import type { PortalKind, PublicBranding } from '@/types/school';

/**
 * Loads non-sensitive public branding settings (name, logo, backgrounds, vision/mission)
 * from MongoDB for unauthenticated Home and Login pages.
 */
export async function getPublicBranding(portal: PortalKind = 'school'): Promise<PublicBranding> {
  try {
    const collection = await getCollection();
    const record = await collection.findOne(
      { _id: portalDocId(portal) },
      {
        projection: {
          'data.settings.name': 1,
          'data.settings.logo': 1,
          'data.settings.bg': 1,
          'data.settings.loginBg': 1,
          'data.settings.vision': 1,
          'data.settings.mission': 1,
        },
      }
    );
    const s = record?.data?.settings;
    if (!s || typeof s !== 'object') return {};
    return {
      name: s.name || undefined,
      logo: s.logo || undefined,
      bg: s.bg || undefined,
      loginBg: s.loginBg || undefined,
      vision: s.vision || undefined,
      mission: s.mission || undefined,
    };
  } catch {
    return {};
  }
}
