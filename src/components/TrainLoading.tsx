/** Layar tunggu. Kereta jalan di rel sampai isinya siap. */
export function TrainLoading({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div role="status" className={`mx-auto flex w-full max-w-xs flex-col items-center gap-4 px-4 py-16 ${className}`}>
      <svg aria-hidden viewBox="0 0 240 40" className="w-full overflow-hidden text-action">
        <path d="M0 36h240" stroke="var(--c-line)" strokeWidth="5" />
        <g className="train-loading">
          <path d="M0 8h58v24H0zM62 8h58c13 0 22 9 24 24H62z" fill="currentColor" />
          <path d="M7 14h13v8H7zM24 14h13v8H24zM41 14h11v8H41zM69 14h13v8H69zM86 14h13v8H86zM104 14h16c7 0 11 3 14 8h-30z" fill="var(--c-paper)" />
        </g>
      </svg>
      <p className="font-medium text-ink/75">{label}</p>
    </div>
  );
}
