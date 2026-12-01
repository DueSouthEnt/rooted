import type { ChangeEvent } from "react";

/** Close the calendar as soon as a day is chosen. The value is already the calendar day. */
export function pickDate(event: ChangeEvent<HTMLInputElement>, apply?: (value: string) => void) {
  apply?.(event.currentTarget.value);
  event.currentTarget.blur();
}
