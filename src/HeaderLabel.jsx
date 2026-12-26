import Icon from './Icon.jsx';

/**
 * The Header Label (threejs-ui README → Header Label), windowed: top middle, the mode icons (headerLabel.js's
 * headerIcons), then `parts` ([text, …]), a | divider between them; clicks pass through it. `sbs`: null, or in the
 * 3D: SBS views 'half' or 'full': one in each eye, squeezed in Half as the scene is. In XR: HeaderPlaque.jsx.
 */
export function HeaderLabel({ icons, parts, sbs = null }) {
  const one = (
    <div className="header-label">
      <span className="header-icons">
        {icons.map((name) => (
          <Icon key={name} name={name} />
        ))}
      </span>
      {parts.map((text, i) => (
        <span key={i} className="header-text">
          {text}
        </span>
      ))}
    </div>
  );
  if (!sbs) return one;
  return (
    <div className={`header-label-eyes ${sbs}`} aria-hidden>
      {[0, 1].map((eye) => (
        <div key={eye} className="header-label-eye">
          {one}
        </div>
      ))}
    </div>
  );
}
