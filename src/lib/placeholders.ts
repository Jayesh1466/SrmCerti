import { columnKey } from "@/lib/columns";

const PLACEHOLDER = /\{\{\s*([^{}]+?)\s*\}\}/g;

// Names used as {{name}} in a string.
export function placeholderNames(text: string): string[] {
  return Array.from(text.matchAll(PLACEHOLDER), (m) => m[1]);
}

// Substitute {{placeholder}} tokens in a string with values from a data map keyed by columnKey().
// Unknown ones become blank, or whatever `fallback` returns.
export function substitutePlaceholders(
  text: string,
  data: Record<string, string>,
  fallback: (name: string) => string = () => ""
): string {
  return text.replace(PLACEHOLDER, (_match, name: string) => data[columnKey(name)] ?? fallback(name));
}

export function applyCaseTransform(text: string, transform?: string): string {
  switch (transform) {
    case "upper":
      return text.toUpperCase();
    case "lower":
      return text.toLowerCase();
    case "title":
      return text.replace(/\w\S*/g, (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase());
    default:
      return text;
  }
}
