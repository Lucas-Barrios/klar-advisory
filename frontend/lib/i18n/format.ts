/** Fill {placeholders} in a translated string: fill('{n} left', { n: 3 }) → '3 left'. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match))
}
