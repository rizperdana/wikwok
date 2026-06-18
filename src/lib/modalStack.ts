/** Tracks open dialogs so only the topmost one reacts to Escape. */
const stack: symbol[] = [];

export function pushModal(id: symbol): void {
  stack.push(id);
}

export function popModal(id: symbol): void {
  const i = stack.lastIndexOf(id);
  if (i >= 0) stack.splice(i, 1);
}

export function isTopModal(id: symbol): boolean {
  return stack.length > 0 && stack[stack.length - 1] === id;
}
