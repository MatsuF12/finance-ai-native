type SetState<T> = (next: T | ((previous: T) => T)) => void;

const slots: unknown[] = [];
let cursor = 0;

export function fakeUseState<T>(initial: T | (() => T)): [T, SetState<T>] {
  const index = cursor;
  cursor += 1;
  if (index >= slots.length) slots.push(typeof initial === "function" ? (initial as () => T)() : initial);
  const setState: SetState<T> = (next) => {
    slots[index] = typeof next === "function" ? (next as (previous: T) => T)(slots[index] as T) : next;
  };
  return [slots[index] as T, setState];
}

export function runHook<R>(hook: () => R): R {
  cursor = 0;
  return hook();
}

export function resetHookState(): void {
  slots.length = 0;
  cursor = 0;
}
