'use client';

import { useState, useEffect } from 'react';
import ProductForm from '@/components/admin/ProductForm';
import { useParams } from 'next/navigation';

export default function EditProductPage() {
  const params = useParams();
  const [initialData, setInitialData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await fetch(`/api/admin/products/${params.id}`);
        if (res.ok) {
          const data = await res.json();
          setInitialData(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProduct();
  }, [params.id]);

  if (isLoading) return <div className="p-8 text-center text-gray-500">Loading produk...</div>;
  if (!initialData) return <div className="p-8 text-center text-red-500">Produk tidak ditemukan</div>;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Edit Produk</h2>
        <p className="text-gray-500 mt-1">Ubah informasi produk: {initialData.name}</p>
      </div>
      
      <ProductForm isEditing={true} initialData={initialData} />
    </div>
  );
}
