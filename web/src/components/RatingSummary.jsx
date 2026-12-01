// Group rollup of post-meal ratings. Used on the ticket and the rate page.
import { summarizeRatings } from '../lib/ratings';

export function Stars({ value, className = '' }) {
  const full = Math.round(value);
  return (
    <span className={`text-tomato tracking-wider ${className}`} aria-label={`${value} out of 5 stars`}>
      {'★'.repeat(full)}<span className="text-ink/20">{'★'.repeat(5 - full)}</span>
    </span>
  );
}

export default function RatingSummary({ session }) {
  const summary = summarizeRatings(session.ratings);
  if (!summary.count) return null;
  const groupSize = Object.keys(session.members || {}).length || session.expectedGroupSize;

  return (
    <div className="p-4 rounded-xl bg-white border border-ink/10">
      <p className="font-mono text-xs text-ink/50">THE TABLE'S VERDICT</p>
      <div className="flex items-baseline gap-2 mt-1">
        <span className="font-display text-3xl font-bold">{summary.avgStars}</span>
        <Stars value={summary.avgStars} />
      </div>
      <p className="text-sm text-ink/70 mt-1">
        {summary.wouldReturn} of {summary.count} would go back · {summary.count} of {groupSize} rated
      </p>
      {summary.dishes.length > 0 && (
        <p className="text-sm text-ink/70 mt-2">
          <span className="font-medium text-ink">Standouts:</span> {summary.dishes.join(', ')}
        </p>
      )}
    </div>
  );
}
