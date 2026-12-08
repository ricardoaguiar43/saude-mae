import "server-only";
import nodemailer from "nodemailer";
import type { Email, EnviadorEmail } from "./index";

/** Gmail SMTP com senha de app (SMTP_USER, SMTP_PASS); remetente em LEMBRETES_REMETENTE. */
export function criarEnviadorSmtp(): EnviadorEmail {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass) throw new Error("SMTP_USER e SMTP_PASS não configurados.");
  const transporte = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
  const de = process.env.LEMBRETES_REMETENTE || user;
  return {
    async enviar({ para, assunto, texto, html }: Email) {
      await transporte.sendMail({ from: de, to: para, subject: assunto, text: texto, html });
    },
  };
}
