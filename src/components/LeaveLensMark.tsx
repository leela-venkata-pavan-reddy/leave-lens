/** The LeaveLens mark: a calendar page with a leaf cut into its corner. */
export function LeaveLensMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1V3a1 1 0 0 1 1-1Zm-1 7v10h14V9H6Z" />
      <path d="M12 11c3.5 0 5 2 5 4.5-2.5 0-5-1.2-5-4.5Z" />
    </svg>
  );
}
