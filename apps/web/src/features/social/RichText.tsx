import { Fragment } from 'react';
import { Link } from 'react-router-dom';

/** Renders caption/comment text with linked #hashtags and @mentions. Text is never injected as HTML. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/([#@][\p{L}\p{N}_.]{2,40})/gu);
  return (
    <span className={className}>
      {parts.map((p, i) => {
        if (p.startsWith('#')) return <Link key={i} to={`/app/explore/tags/${encodeURIComponent(p.slice(1).toLowerCase())}`} className="font-medium text-cyan hover:underline">{p}</Link>;
        if (p.startsWith('@')) return <Link key={i} to={`/app/u/${encodeURIComponent(p.slice(1).replace(/\.$/, ''))}`} className="font-medium text-volt-ink hover:underline">{p}</Link>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </span>
  );
}
