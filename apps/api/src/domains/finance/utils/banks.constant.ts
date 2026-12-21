export interface BankOption {
  id: string;
  name: string;
}

export const BANKS: readonly BankOption[] = [
  { id: "banco-do-brasil", name: "Banco do Brasil" },
  { id: "banco-inter", name: "Banco Inter" },
  { id: "banco-original", name: "Banco Original" },
  { id: "banco-safra", name: "Banco Safra" },
  { id: "banrisul", name: "Banrisul" },
  { id: "bradesco", name: "Bradesco" },
  { id: "btg-pactual", name: "BTG Pactual" },
  { id: "c6-bank", name: "C6 Bank" },
  { id: "caixa", name: "Caixa Econômica Federal" },
  { id: "itau", name: "Itaú" },
  { id: "mercado-pago", name: "Mercado Pago" },
  { id: "neon", name: "Neon" },
  { id: "next", name: "Next" },
  { id: "nubank", name: "Nubank" },
  { id: "picpay", name: "PicPay" },
  { id: "santander", name: "Santander" },
  { id: "sicoob", name: "Sicoob" },
  { id: "sicredi", name: "Sicredi" },
];
