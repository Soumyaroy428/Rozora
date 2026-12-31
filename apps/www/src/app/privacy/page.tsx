import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | Rozora Student',
  description:
    'How Rozora Student collects, uses, protects, and deletes your personal information.',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-slate-800">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        Privacy Policy — Rozora Student
      </h1>
      <p className="mt-2 text-sm text-slate-500">Last updated: December 31, 2026</p>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">1. Who We Are</h2>
        <p className="leading-7">
          Rozora Student (&ldquo;Rozora&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;) helps students
          and part-time workers discover nearby verified shifts, complete identity verification,
          check in to shifts, and track work history and earnings. For privacy questions, contact us
          at{' '}
          <a
            href="mailto:rozora2026@gmail.com"
            className="font-medium text-teal-700 underline underline-offset-2"
          >
            rozora2026@gmail.com
          </a>
          .
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">2. Information We Collect</h2>
        <ul className="list-disc space-y-2 pl-6 leading-7">
          <li>
            <strong>Account &amp; Profile Details:</strong> Name, email address, phone number (when
            provided), worker role, and optional education details (such as college, course, and
            academic year).
          </li>
          <li>
            <strong>Identity Verification Documents:</strong> When you choose manual verification,
            you may upload images or PDFs of supported identity documents (such as Voter ID, Driving
            Licence, Passport, or optional Aadhaar copy) solely for eligibility and safety review.
          </li>
          <li>
            <strong>Foreground Location:</strong> Approximate and precise location is accessed only
            while you actively use the app to discover nearby shifts and verify shift check-in
            inside the employer&rsquo;s geofence. We do not continuously track your location in the
            background.
          </li>
          <li>
            <strong>Camera:</strong> Used only when you open the QR scanner to check in to a shift.
          </li>
          <li>
            <strong>Notifications &amp; Device Tokens:</strong> Used to send shift updates,
            verification status updates, and important account alerts.
          </li>
        </ul>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">3. How We Use Your Information</h2>
        <ul className="list-disc space-y-2 pl-6 leading-7">
          <li>Create and authenticate your account using OTP verification.</li>
          <li>Show nearby eligible shifts and prevent duplicate or conflicting bookings.</li>
          <li>Review manual identity verification submissions and protect platform safety.</li>
          <li>
            Confirm attendance, calculate earnings, and communicate support or payout updates.
          </li>
        </ul>
        <p className="leading-7">We do not sell your personal information to third parties.</p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">4. Data Security &amp; Storage</h2>
        <p className="leading-7">
          All data transmitted between the Rozora Student app and our servers is encrypted in
          transit using HTTPS/TLS. Authentication tokens are stored securely on-device using Android
          secure storage, and access to verification records is restricted to authorized reviewers
          with role-based access control.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">5. Data Retention</h2>
        <p className="leading-7">
          We keep account and work history records while your account remains active or as required
          for safety, dispute resolution, and legal compliance. Verification submissions are
          retained only as long as necessary to establish and audit worker eligibility.
        </p>
      </section>

      <section id="delete-account" className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">
          6. Account &amp; Data Deletion Requests
        </h2>
        <p className="leading-7">
          You may request deletion of your Rozora Student account and associated personal data at
          any time by emailing{' '}
          <a
            href="mailto:rozora2026@gmail.com?subject=Account%20Deletion%20Request%20-%20Rozora%20Student"
            className="font-medium text-teal-700 underline underline-offset-2"
          >
            rozora2026@gmail.com
          </a>{' '}
          from your registered email address with the subject line{' '}
          <strong>&ldquo;Account Deletion Request — Rozora Student&rdquo;</strong>. We will verify
          your request and delete your personal data (except records required by law) within 30
          days.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">7. Children&rsquo;s Privacy</h2>
        <p className="leading-7">
          Rozora Student is intended strictly for users aged 18 and older. We do not knowingly
          collect personal data from children under 18.
        </p>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold text-slate-900">8. Contact Us</h2>
        <p className="leading-7">
          If you have any questions about this Privacy Policy, please email{' '}
          <a
            href="mailto:rozora2026@gmail.com"
            className="font-medium text-teal-700 underline underline-offset-2"
          >
            rozora2026@gmail.com
          </a>
          .
        </p>
      </section>
    </main>
  );
}
