import type { Clock } from "@/shared/types";

// The product is used in Brazil, so "today" is the day in São Paulo, not the server's UTC day.
export function createSystemClock(): Clock {
  return {
    today: () => SAO_PAULO_DAY.format(new Date()),
  };
}

const SAO_PAULO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
