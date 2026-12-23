export function ReadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="work-failed" role="alert">
      <span>{message}</span>
      <button type="button" className="app-button is-quiet" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
