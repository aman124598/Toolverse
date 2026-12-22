import Link from 'next/link';
import Image from 'next/image';

export default function SiteHeader({
  directory = false,
}: {
  directory?: boolean;
}) {
  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-50 border-b border-white/10 bg-background/90 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-xl font-bold tracking-tight text-white"
        >
          <Image
            src="/logo.svg"
            alt=""
            width={38}
            height={38}
            className="rounded-xl ring-1 ring-white/15"
          />
          Toolverse
        </Link>
        <Link
          href={directory ? '/' : '/tools'}
          className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-accent hover:bg-accent/10"
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          >
            <path
              d={
                directory
                  ? 'M3 10 12 3 21 10V21H15V14H9V21H3Z'
                  : 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
              }
            />
          </svg>
          {directory ? 'Home' : 'All Tools'}
        </Link>
      </div>
    </nav>
  );
}
