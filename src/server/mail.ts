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

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const URL_RE = /https?:\/\/[^\s<>"]+/g;

/**
 * Version HTML de l'e-mail : un lien seul sur sa ligne devient un bouton cliquable (avec le lien en clair dessous),
 * les autres adresses deviennent des liens. Certaines messageries n'affichent pas comme un lien une longue adresse
 * en texte brut : le bouton évite que le lien de confirmation apparaisse comme « une série de codes ».
 */
export function mailHtml(text: string, button = 'Ouvrir le lien'): string {
  const body = text
    .split('\n\n')
    .map((para) => {
      const line = para.trim();
      if (/^https?:\/\/\S+$/.test(line)) {
        const u = esc(line);
        return `<p style="margin:24px 0"><a href="${u}" style="display:inline-block;background:#7b2d6f;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${esc(button)}</a></p>
<p style="font-size:12px;color:#666">Si le bouton ne fonctionne pas, copie ce lien dans ton navigateur :<br><a href="${u}" style="color:#7b2d6f;word-break:break-all">${u}</a></p>`;
      }
      const html = esc(para)
        .replace(URL_RE, (u) => `<a href="${u}" style="color:#7b2d6f">${u}</a>`)
        .replace(/\n/g, '<br>');
      return `<p style="margin:0 0 14px">${html}</p>`;
    })
    .join('\n');
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#f7f4f8;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#222"><div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px">${body}</div></body></html>`;
}

/** Envoi d'e-mail via le SMTP de ta boîte o2switch. Sans SMTP configuré, l'e-mail est affiché dans les journaux. */
export async function sendMail(to: string, subject: string, text: string, button?: string): Promise<void> {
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
  const full = `${text}\n\n—\nPolyamour · ${siteUrl()}\nTu reçois cet e-mail parce qu’un compte Polyamour utilise cette adresse.`;
  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? `Polyamour <${process.env.SMTP_USER}>`,
    to,
    subject,
    text: full,
    html: mailHtml(full, button),
    // base64 plutôt que quoted-printable : les longs liens ne sont pas coupés ni transformés (« =3D ») en route.
    textEncoding: 'base64',
  });
}

export const mails = {
  verify: (link: string) => ({
    subject: 'Confirme ton adresse e-mail',
    button: 'Confirmer mon adresse',
    text: `Bienvenue sur Polyamour !\n\nPour confirmer ton adresse et continuer ton inscription, ouvre ce lien (valable 48 h) :\n\n${link}\n\nSi tu n’es pas à l’origine de cette inscription, ignore simplement cet e-mail.`,
  }),
  reset: (link: string) => ({
    subject: 'Réinitialise ton mot de passe',
    button: 'Choisir un nouveau mot de passe',
    text: `Pour choisir un nouveau mot de passe, ouvre ce lien (valable 1 h) :\n\n${link}\n\nSi tu n’as rien demandé, ignore cet e-mail : ton mot de passe reste inchangé.`,
  }),
  magic: (link: string) => ({
    subject: 'Ton lien de connexion',
    button: 'Me connecter',
    text: `Pour te connecter à Polyamour, ouvre ce lien (valable 15 minutes) :\n\n${link}\n\nSi tu n’as rien demandé, ignore cet e-mail.`,
  }),
  passwordChanged: () => ({
    subject: 'Ton mot de passe a été modifié',
    text: `Le mot de passe de ton compte Polyamour vient d’être modifié et tes autres appareils ont été déconnectés.\n\nSi ce n’est pas toi, choisis tout de suite un nouveau mot de passe : ${siteUrl()}/mot-de-passe`,
  }),
  notice: () => ({
    subject: 'Un message de l’équipe de modération',
    text: `L’équipe de modération de Polyamour t’a envoyé un message. Connecte-toi pour le lire : ${siteUrl()}/parametres`,
  }),
};
