'use client';

import { useEffect, useRef } from 'react';

export type MobilePlatform = 'android' | 'ios';

const ANDROID_APP_URL = process.env.NEXT_PUBLIC_ANDROID_APP_URL?.trim() ?? '';
const IOS_APP_URL = process.env.NEXT_PUBLIC_IOS_APP_URL?.trim() ?? '';

interface DownloadDialogProps {
  platform: MobilePlatform | null;
  onClose: () => void;
}

export function DownloadDialog({ platform, onClose }: DownloadDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (platform && !dialog.open) {
      dialog.showModal();
    } else if (!platform && dialog.open) {
      dialog.close();
    }
  }, [platform]);

  const activePlatform = platform ?? 'android';
  const configuredUrl = activePlatform === 'android' ? ANDROID_APP_URL : IOS_APP_URL;
  const isAndroid = activePlatform === 'android';

  return (
    <dialog
      ref={dialogRef}
      id="worker-app-download-dialog"
      aria-labelledby="download-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          dialogRef.current?.close();
        }
      }}
      className="m-auto w-[min(92vw,28rem)] rounded-2xl border border-rw-border bg-white p-6 text-rw-ink shadow-xl"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-rw-coral">
            Mobile App Only — Worker Panel
          </p>
          <h2 id="download-dialog-title" className="mt-1 text-xl font-bold text-rw-indigo">
            {isAndroid ? 'Get Rozora Worker for Android' : 'Get Rozora Worker for iOS'}
          </h2>
        </div>
        <form method="dialog">
          <button
            type="submit"
            aria-label="Close download modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rw-border text-rw-ink hover:bg-rw-surface"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </form>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-rw-muted">
        Worker sign-in, KYC verification, live 30s QR + GPS check-ins, and UPI withdrawals run
        exclusively inside the <strong>Rozora Worker</strong> mobile app — not on a web dashboard.
      </p>

      <div className="mt-5 rounded-xl border border-rw-border bg-rw-surface p-4 text-sm">
        {configuredUrl ? (
          <div className="space-y-3">
            <p className="font-medium text-rw-ink">
              {isAndroid
                ? 'Tap below to open the official Android download link:'
                : 'Tap below to open the official iOS App Store / TestFlight link:'}
            </p>
            <a
              href={configuredUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rw-indigo px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-rw-indigo-hover"
            >
              {isAndroid ? 'Open Android Download' : 'Open iOS App Link'}
            </a>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="font-semibold text-rw-indigo">
              {isAndroid ? 'Android Play Store Release Preparing' : 'iOS App Store Build Preparing'}
            </p>
            <p className="text-rw-muted leading-relaxed">
              {isAndroid
                ? 'The signed Android App Bundle (.aab) is built for Play Console review. Set NEXT_PUBLIC_ANDROID_APP_URL to link directly to Play Store or APK distribution.'
                : 'The iOS worker app release is being prepared for TestFlight and App Store Connect. Set NEXT_PUBLIC_IOS_APP_URL to link directly once live.'}
            </p>
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <a
          href="#how-it-works"
          onClick={() => dialogRef.current?.close()}
          className="text-xs font-semibold text-rw-indigo underline-offset-4 hover:underline"
        >
          See how the mobile app works
        </a>
        <form method="dialog">
          <button
            type="submit"
            className="rounded-lg bg-rw-lavender px-4 py-2 text-xs font-semibold text-rw-indigo hover:opacity-90"
          >
            Done
          </button>
        </form>
      </div>
    </dialog>
  );
}
