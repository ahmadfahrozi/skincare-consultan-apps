import ProductForm from '@/components/admin/ProductForm';

export default function NewProductPage() {
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Tambah Produk Baru</h2>
        <p className="text-gray-500 mt-1">Lengkapi informasi di bawah untuk menambahkan produk ke katalog.</p>
      </div>
      
      <ProductForm />
    </div>
  );
}
