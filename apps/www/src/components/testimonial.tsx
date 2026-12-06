interface TestimonialProps {
  quote: string;
  name: string;
  role: string;
  company: string;
  rating: number;
}

export function Testimonial({ quote, name, role, company, rating }: TestimonialProps) {
  const stars = Array.from({ length: rating }).map((_, i) => (
    <svg key={i} className="h-4 w-4 text-accent" fill="currentColor" viewBox="0 0 20 20">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.785.57-1.84-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.384-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
  ));

  return (
    <div className="rounded-2xl border border-border-subtle bg-white p-6">
      <div className="flex items-center gap-2 mb-3">{stars}</div>
      <p className="mb-4 text-sm text-text leading-relaxed italic">“{quote}”</p>
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-surface"></div>
        <div>
          <div className="text-sm font-semibold text-text">{name}</div>
          <div className="text-xs text-text-muted">
            {role}, {company}
          </div>
        </div>
      </div>
    </div>
  );
}
