export type Email = { para: string; assunto: string; texto: string; html?: string };

export interface EnviadorEmail {
  enviar(email: Email): Promise<void>;
}
