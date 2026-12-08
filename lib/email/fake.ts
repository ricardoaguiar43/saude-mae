import type { Email, EnviadorEmail } from "./index";

/** Enviador de teste: guarda os e-mails e pode falhar para destinatários escolhidos. */
export class EnviadorFake implements EnviadorEmail {
  enviados: Email[] = [];
  falharPara = new Set<string>();

  async enviar(email: Email) {
    if (this.falharPara.has(email.para)) throw new Error(`falha simulada para ${email.para}`);
    this.enviados.push(email);
  }
}
