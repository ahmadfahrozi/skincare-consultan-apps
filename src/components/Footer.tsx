import Link from 'next/link';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-gray-100 pt-16 pb-8 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8 mb-12">
          
          {/* Brand */}
          <div>
            <Link href="/" className="flex items-center gap-2 mb-4 group">
              <div className="w-8 h-8 bg-gray-900 rounded-lg flex items-center justify-center shadow-sm">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
              </div>
              <span className="text-xl font-bold text-gray-900 tracking-tight">SkinCheck</span>
            </Link>
            <p className="text-gray-500 text-sm leading-relaxed mb-6">
              Your personal skincare assistant. Discover, verify, and understand the products you use everyday.
            </p>
          </div>

          {/* Explore */}
          <div>
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Explore</h3>
            <ul className="flex flex-col gap-3">
              <li><Link href="/products" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">Products</Link></li>
              <li><Link href="/products?category=serum" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">Categories</Link></li>
              <li><Link href="/products?sort=relevance" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">Brands</Link></li>
            </ul>
          </div>

          {/* Verification */}
          <div>
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Verification</h3>
            <ul className="flex flex-col gap-3">
              <li><Link href="/verify" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">Verify Product</Link></li>
              <li><Link href="/verify" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">BPOM Information</Link></li>
              <li><span className="text-sm text-gray-400 cursor-not-allowed flex items-center gap-2">Barcode Scanner <span className="bg-gray-100 text-gray-500 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase">Soon</span></span></li>
            </ul>
          </div>

          {/* Skin tracking */}
          <div>
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Skin Tracking</h3>
            <ul className="flex flex-col gap-3">
              <li><Link href="/skin-analysis" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">Skin Check</Link></li>
              <li><Link href="/skin-progress" className="text-sm text-gray-500 hover:text-gray-900 transition-colors">Skin Progress</Link></li>
            </ul>
          </div>

        </div>

        {/* Bottom */}
        <div className="pt-8 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-gray-400 text-sm">
            © {currentYear} SkinCheck. All rights reserved.
          </p>
          <p className="text-gray-400 text-xs text-center md:text-right max-w-xl leading-relaxed">
            Product information is provided for informational purposes. BPOM verification status is based on the checked source and verification date. We do not provide medical advice.
          </p>
        </div>
      </div>
    </footer>
  );
}
