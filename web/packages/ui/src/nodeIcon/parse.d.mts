export interface ParsedIconifyValue {
  prefix: string;
  name: string;
}

export function parseIconifyValue(
  value?: string | null,
): ParsedIconifyValue | null;

export function formatIconifyValue(prefix: string, name: string): string;

export function getIconifySvgUrl(prefix: string, name: string): string;
