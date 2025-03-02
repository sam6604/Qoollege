import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface OnboardingBannerProps {
  title: string;
  subtitle: string;
  link: string;
}

export function OnboardingBanner({
  title,
  subtitle,
  link,
}: OnboardingBannerProps) {
  return (
    <div className="pointer-events-auto overflow-hidden bg-gradient-to-r from-main to-main/90 text-white shadow-lg transition-all hover:shadow-2xl group sm:rounded-xl duration-200">
      <Link
        href={link}
        className="flex items-center justify-between px-6 py-4 sm:px-8"
      >
        <div className="flex items-center space-x-4">
          <div className="hidden sm:block">
            <div className="rounded-full bg-primary-light/20 flex items-center justify-center">
              <svg
                className="size-8 text-primary-light animate-bounce"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 10V3L4 14h7v7l9-11h-7z"
                />
              </svg>
            </div>
          </div>
          <div className="flex flex-col">
            <h3 className="text-lg font-semibold leading-6">{title}</h3>
            <p className="mt-1 text-sm text-primary-light/90">{subtitle}</p>
          </div>
        </div>
        <div className="ml-4 flex-shrink-0">
          <ArrowRight className="size-8 text-primary-light group-hover:translate-x-2 duration-200" />
        </div>
      </Link>
    </div>
  );
}
