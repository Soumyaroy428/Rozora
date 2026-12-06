import Link from 'next/link';

const footerLinks = {
  Product: ['Features', 'Pricing', 'Integrations', 'Changelog'],
  Company: ['About', 'Blog', 'Careers', 'Contact'],
  Resources: ['Docs', 'Help Center', 'Privacy', 'Terms'],
};

export function Footer() {
  return (
    <footer className="border-t border-border-subtle bg-surface text-text-muted">
      <div className="section px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 mb-16">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-6">
              <div className="h-6 w-6 rounded-lg bg-brand text-white font-heading font-bold text-xs shadow-lg shadow-brand/30">
                R
              </div>
              <span className="font-heading font-bold text-lg tracking-tight text-text">
                Rozora
              </span>
            </div>
            <p className="text-sm max-w-xs leading-relaxed">
              The trusted workforce operations platform for hiring verified staff, managing shifts,
              and paying workers instantly.
            </p>
          </div>
          {Object.entries(footerLinks).map(([title, items]) => (
            <div key={title}>
              <h3 className="mb-4 text-sm font-semibold text-text uppercase tracking-wider">
                {title}
              </h3>
              <ul className="space-y-2 text-sm">
                {items.map((item) => (
                  <li key={item}>
                    <Link
                      href={`#${item.toLowerCase()}`}
                      className="hover:text-brand transition-colors"
                    >
                      {item}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="border-t border-border-subtle pt-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs">
          <p className="text-text-muted">
            © {new Date().getFullYear()} Rozora. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <a
              href="https://github.com/Soumyaroy428/Rozora.git"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text transition-colors"
            >
              GitHub
            </a>
            <a href="#privacy" className="hover:text-text transition-colors">
              Privacy
            </a>
            <a href="#terms" className="hover:text-text transition-colors">
              Terms
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
