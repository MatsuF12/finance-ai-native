import type { Clock } from "@/shared/types";

export function createSystemClock(): Clock {
  return {
    today: () => SAO_PAULO_DAY.format(new Date()),
  };
}

const SAO_PAULO_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
