import type { ChangeEvent } from "react";

/** Close the calendar as soon as a day is chosen. Blur waits a tick so the new day is not wiped. */
export function pickDate(event: ChangeEvent<HTMLInputElement>, apply?: (value: string) => void) {
  const input = event.currentTarget;
  const value = input.value;
  if (value) apply?.(value);
  window.setTimeout(() => input.blur(), 0);
}
