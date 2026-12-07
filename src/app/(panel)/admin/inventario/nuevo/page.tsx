import { PageHeader } from '@/components/page-header';
import { ProductoForm } from '../producto-form';

export default function NuevoProductoPage() {
  return (
    <>
      <PageHeader titulo="Nuevo producto" descripcion="Alta de un producto o reloj de entrega." />
      <ProductoForm />
    </>
  );
}
