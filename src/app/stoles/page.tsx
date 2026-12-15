import StolesConfigurator from '@/components/Stoles/StolesConfigurator';
import { fetchStolesCatalog } from '@/utils/stolesPricing';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata = {
  title: 'Custom Ceremonial Stoles Configurator | SashCraft',
  description:
    'Configure custom Heavy Fabric, Satin, and Velvet ceremonial stoles with your choice of size, layer, border lace, and tassel finish. Instant INR pricing.',
};

export default async function StolesPage() {
  const initialCatalog = await fetchStolesCatalog();
  return <StolesConfigurator initialCatalog={initialCatalog} />;
}
