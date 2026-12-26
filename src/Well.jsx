import { Fragment } from 'react';
import { LINK_PREFIX } from './about.js';

/** A well (threejs-ui LOOK.md), read-only: `rows` ([name, value, { meter, warn, title }?]), names dimmed, values beside them, wrapping, then `meter`'s bar (0–1 full; reddish while `warn`) at the right; `links`: { name: address } for the values that are links. */
export default function Well({ rows, links, className = '' }) {
  return (
    <div className={`menu-well selectable ${className}`}>
      {rows.map(([name, value, { meter, warn, title } = {}]) => (
        <Fragment key={name}>
          <span className="well-name" title={title}>{name}</span>
          <span className={`well-value${meter != null ? ' metered' : ''}${warn ? ' warn' : ''}`} title={title}>
            {links?.[name] ? (
              <a href={links[name]} target="_blank" rel="noreferrer" data-menu-id={`${LINK_PREFIX}${links[name]}`}>
                {value}
              </a>
            ) : (
              value
            )}
            {meter != null && (
              <span className="menu-meter" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(meter * 100)}>
                <span style={{ width: `${(meter * 100).toFixed(1)}%` }} />
              </span>
            )}
          </span>
        </Fragment>
      ))}
    </div>
  );
}
