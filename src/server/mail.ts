import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';

let transporter: Transporter | null = null;

declare global {
  // eslint-disable-next-line no-var
  var __polyamourOutbox: { to: string; subject: string; text: string }[] | undefined;
}

export function siteUrl(): string {
  return (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}

/** Envoi d'e-mail via le SMTP de ta boîte o2switch. Sans SMTP configuré, l'e-mail est affiché dans les journaux. */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  if (!process.env.SMTP_HOST) {
    globalThis.__polyamourOutbox = [...(globalThis.__polyamourOutbox ?? []), { to, subject, text }].slice(-50);
    console.log(`[polyamour] e-mail (SMTP non configuré) à ${to} : ${subject}\n${text}`);
    return;
  }
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    });
  }
  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? `Polyamour <${process.env.SMTP_USER}>`,
    to,
    subject,
    text: `${text}\n\n—\nPolyamour · ${siteUrl()}\nTu reçois cet e-mail parce qu’un compte Polyamour utilise cette adresse.`,
  });
}

export const mails = {
  verify: (link: string) => ({
    subject: 'Confirme ton adresse e-mail',
    text: `Bienvenue sur Polyamour !\n\nPour confirmer ton adresse et continuer ton inscription, ouvre ce lien (valable 48 h) :\n${link}\n\nSi tu n’es pas à l’origine de cette inscription, ignore simplement cet e-mail.`,
  }),
  reset: (link: string) => ({
    subject: 'Réinitialise ton mot de passe',
    text: `Pour choisir un nouveau mot de passe, ouvre ce lien (valable 1 h) :\n${link}\n\nSi tu n’as rien demandé, ignore cet e-mail : ton mot de passe reste inchangé.`,
  }),
  magic: (link: string) => ({
    subject: 'Ton lien de connexion',
    text: `Pour te connecter à Polyamour, ouvre ce lien (valable 15 minutes) :\n${link}\n\nSi tu n’as rien demandé, ignore cet e-mail.`,
  }),
  notice: () => ({
    subject: 'Un message de l’équipe de modération',
    text: `L’équipe de modération de Polyamour t’a envoyé un message. Connecte-toi pour le lire : ${siteUrl()}/parametres`,
  }),
};
