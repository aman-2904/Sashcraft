import FlagsConfigurator from '@/components/Flags/FlagsConfigurator';
import { fetchFlagsCatalog } from '@/utils/flagsPricing';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Custom Ceremonial & Promotional Flags Configurator | SashCraft',
  description:
    'Configure custom Satin, Heavy Fabric, and Umbrella Fabric flags with instant INR pricing, Single & Double Side print options, or request any custom size.',
};

export default async function FlagsPage() {
  const initialCatalog = await fetchFlagsCatalog();
  return <FlagsConfigurator initialCatalog={initialCatalog} />;
}
