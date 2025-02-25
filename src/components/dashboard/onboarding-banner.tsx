// components/dashboard/onboarding-banner.tsx
import Link from "next/link";

export function OnboardingBanner() {
  return (
    <div className="pointer-events-auto flex items-center justify-between gap-x-6 bg-primary px-6 py-2.5 sm:rounded-xl sm:py-3 sm:pl-4 sm:pr-3.5">
      <p className="text-sm leading-6 text-white">
        <Link href="/onboarding">
          <strong className="font-semibold">Onboarding Pending!</strong>
          <svg viewBox="0 0 2 2" className="mx-2 inline h-0.5 w-0.5 fill-current" aria-hidden="true">
            <circle cx={1} cy={1} r={1} />
          </svg>
          Seems like you haven't completed the onboarding process yet. Click here to get started!
        </Link>
      </p>
    </div>
  );
}