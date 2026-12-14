// Where an overrun's money came from. The label always states the source (FS-37: never silent).
export function overrunLabel(
  origin: "none" | "reserve" | "reserve_awaiting_confirmation" | "main_balance",
): string | null {
  switch (origin) {
    case "none":
      return null;
    case "reserve":
      return "Estouro coberto pela reserva";
    case "reserve_awaiting_confirmation":
      return "Estouro aguardando confirmação da reserva";
    case "main_balance":
      return "Estouro pago com o saldo do mês, sem reserva. Sugestão: realocar no próximo ciclo";
  }
}
