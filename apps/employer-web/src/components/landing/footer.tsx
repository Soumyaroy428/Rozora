import Link from 'next/link';

const footerLinks = {
  Product: ['Features', 'How it works', 'Why Rozora', 'Who can use'],
  Portal: [
    { label: 'Sign In', href: '/login' },
    { label: 'New Registration', href: '/login?mode=register' },
    { label: 'Dashboard', href: '/dashboard' },
  ],
};

export function Footer() {
  return (
    <footer className="border-t border-border-subtle bg-surface text-text-muted">
      <div className="section px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          <div className="col-span-2">
            <Link href="/" className="inline-block mb-4">
              <img
                src="/logo.png"
                alt="Rozora — Find Work Near You"
                className="h-10 w-auto object-contain"
              />
            </Link>
            <p className="text-sm max-w-xs leading-relaxed">
              The trusted workforce operations platform for hiring verified staff, managing shifts,
              and paying workers instantly.
            </p>
          </div>
          <div>
            <h3 className="mb-4 text-sm font-semibold text-text uppercase tracking-wider">
              Product
            </h3>
            <ul className="space-y-2 text-sm">
              {footerLinks.Product.map((item) => (
                <li key={item}>
                  <Link
                    href={`#${item.toLowerCase().replace(/\s+/g, '-')}`}
                    className="hover:text-brand transition-colors"
                  >
                    {item}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-sm font-semibold text-text uppercase tracking-wider">
              Employer Portal
            </h3>
            <ul className="space-y-2 text-sm">
              {footerLinks.Portal.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:text-brand transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-border-subtle pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs">
          <p className="text-text-muted">
            © {new Date().getFullYear()} Rozora. All rights reserved.
          </p>
          <a
            href="https://github.com/Soumyaroy428/Rozora.git"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-text transition-colors"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
