const ICONIFY_VALUE_RE = /^icon:([a-z0-9-]+):([a-z0-9-]+)$/;

export function parseIconifyValue(value) {
  if (!value || typeof value !== 'string') return null;
  const match = ICONIFY_VALUE_RE.exec(value.trim());
  if (!match) return null;
  return { prefix: match[1], name: match[2] };
}

export function formatIconifyValue(prefix, name) {
  return `icon:${String(prefix).toLowerCase().trim()}:${String(name).toLowerCase().trim()}`;
}

export function getIconifySvgUrl(prefix, name) {
  return `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`;
}
