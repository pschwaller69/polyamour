/**
 * Tests de bout en bout de l'API Polyamour, contre une vraie base MySQL/MariaDB.
 * Lance le serveur construit (dossier deploy/, voir scripts/assemble.sh) et joue des scénarios complets.
 *
 *   DB_HOST=127.0.0.1 DB_USER=… DB_PASSWORD=… DB_NAME=polyamour_test node scripts/test-api.mjs
 *
 * ATTENTION : la base indiquée est entièrement vidée au début des tests.
 */
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import mysql from 'mysql2/promise';

const PORT = Number(process.env.TEST_PORT ?? 3199);
const BASE = `http://127.0.0.1:${PORT}`;
const UPLOAD_DIR = '/tmp/polyamour-test-uploads';
const db = { host: process.env.DB_HOST ?? '127.0.0.1', port: Number(process.env.DB_PORT ?? 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME };
if (!db.database || !/test/.test(db.database)) {
  console.error('DB_NAME doit désigner une base de test (son nom doit contenir « test »).');
  process.exit(2);
}

let passed = 0;
const failures = [];
function check(name, cond, extra) {
  if (cond) passed++;
  else {
    failures.push(name);
    console.log(`  ✗ ${name}${extra !== undefined ? ` → ${JSON.stringify(extra).slice(0, 300)}` : ''}`);
  }
}

// ------------------------------------------------------------------ serveur
const conn = await mysql.createConnection({ ...db, multipleStatements: true });
const [tables] = await conn.query('SHOW TABLES');
await conn.query('SET FOREIGN_KEY_CHECKS = 0');
for (const t of tables) await conn.query(`DROP TABLE \`${Object.values(t)[0]}\``);
await conn.query('SET FOREIGN_KEY_CHECKS = 1');
rmSync(UPLOAD_DIR, { recursive: true, force: true });

if (!existsSync('deploy/server.js')) {
  console.error('Lance d’abord : npm run build && bash scripts/assemble.sh');
  process.exit(2);
}
let log = '';
const server = spawn(process.execPath, ['server.js'], {
  cwd: 'deploy',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: String(PORT),
    HOSTNAME: '127.0.0.1',
    DB_HOST: db.host,
    DB_PORT: String(db.port),
    DB_USER: db.user,
    DB_PASSWORD: db.password ?? '',
    DB_NAME: db.database,
    SITE_URL: BASE,
    UPLOAD_DIR,
    CRON_SECRET: 'secret-de-test',
    ADMIN_EMAILS: 'admin@test.fr, admin2@test.fr',
    INSECURE_COOKIES: '1',
    IP_RATE_FACTOR: '100',
    SMTP_HOST: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));
for (let i = 0; i < 50 && !log.includes('Ready'); i++) await new Promise((r) => setTimeout(r, 200));

const lastLink = (email, path) => {
  const re = new RegExp(`à ${email.replace('.', '\\.')} :[\\s\\S]*?${path}\\?jeton=([A-Za-z0-9_-]+)`, 'g');
  let m;
  let last = null;
  while ((m = re.exec(log))) last = m[1];
  return last;
};

// ------------------------------------------------------------------ client HTTP avec cookies
class Client {
  constructor(name) {
    this.name = name;
    this.cookie = '';
  }
  async raw(path, init = {}) {
    const res = await fetch(BASE + path, { ...init, headers: { origin: BASE, ...(init.headers ?? {}), cookie: this.cookie } });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) {
      const [kv] = c.split(';');
      this.cookie = kv.endsWith('=') ? '' : kv;
    }
    return res;
  }
  async call(action, args = {}, headers = {}) {
    const res = await this.raw(`/api/rpc/${action}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(args) });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, data: json.data, error: json.error };
  }
  async ok(action, args) {
    const r = await this.call(action, args);
    if (r.error) throw new Error(`${this.name} ${action} : ${r.error}`);
    return r.data;
  }
  async upload(bucket, extra = {}, bytes = JPEG) {
    const fd = new FormData();
    fd.set('bucket', bucket);
    for (const [k, v] of Object.entries(extra)) fd.set(k, v);
    fd.set('file', new Blob([bytes], { type: 'image/jpeg' }), 'x.jpg');
    const res = await this.raw('/api/upload', { method: 'POST', body: fd });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, data: json.data, error: json.error };
  }
  async file(bucket, path) {
    return (await this.raw(`/api/files/${bucket}/${path}`)).status;
  }
}
const JPEG = new Uint8Array(Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAMABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDhaKKK6z6A/9k=', 'base64'));
// Même image avec position GPS et orientation 6 (photo prise en portrait).
const JPEG_GPS = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/4QCURXhpZgAATU0AKgAAAAgAAgESAAMAAAABAAYAAIglAAQAAAABAAAAJgAAAAAABAABAAIAAAACTgAAAAACAAUAAAADAAAAXAADAAIAAAACRQAAAAAEAAUAAAADAAAAdAAAAAAAAAAtAAAAAQAAAC4AAAABAAAAAAAAAAEAAAAEAAAAAQAAADIAAAABAAAAAAAAAAH/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAMABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDhaKKK6z6A/9k=', 'base64');

const PROFILE = (over = {}) => ({
  display_name: 'Membre',
  birthdate: '1990-05-01',
  gender: 'femme',
  orientation: 'bi',
  pronouns: 'elle',
  bio: 'Je suis une personne curieuse et bienveillante, j’aime la randonnée et les longues discussions.',
  boundaries: 'Pas de photos non sollicitées.',
  city: 'Lyon',
  country: 'FR',
  lat: 45.76,
  lng: 4.84,
  looking_for: ['relation_durable'],
  relationship_status: 'solo',
  relationship_style: ['non_hierarchique'],
  experience: 'quelques_annees',
  scenario_answer: 'J’en parlerais calmement avec mes partenaires pour comprendre ce qui se joue et trouver un accord.',
  motivation:
    'Pour moi le polyamour, c’est la possibilité d’aimer plusieurs personnes avec honnêteté, en prenant soin de chacune. Je cherche des liens durables, construits dans la communication et le respect des accords de chacun.',
  match_enabled: true,
  ...over,
});

async function member(email, over = {}, { submit = true } = {}) {
  const c = new Client(email);
  await c.ok('signup', { email, password: 'motdepasse-solide' });
  await c.ok('confirmEmail', { token: lastLink(email, '/confirmer'), password: 'motdepasse-solide' });
  await c.ok('saveProfile', { ...PROFILE(over), accept_charter: true });
  const ph = await c.upload('photos');
  c.photo = ph.data;
  if (submit) await c.ok('submitProfile');
  c.id = (await c.ok('me')).userId;
  return c;
}

try {
  console.log('Comptes et connexion');
  const anon = new Client('anonyme');
  check('me sans session → null', (await anon.call('me')).data === null);
  check('action inconnue → 404', (await anon.call('nimporte')).status === 404);
  check('origine étrangère refusée', (await anon.call('signup', { email: 'x@test.fr', password: 'motdepasse-solide' }, { origin: 'https://evil.example' })).status === 403);
  check('mot de passe trop court refusé', !!(await anon.call('signup', { email: 'x@test.fr', password: 'court' })).error);

  const alice = new Client('alice');
  await alice.ok('signup', { email: 'alice@test.fr', password: 'motdepasse-solide' });
  const early = await alice.call('login', { email: 'alice@test.fr', password: 'motdepasse-solide' });
  check('connexion avant confirmation de l’e-mail refusée', early.status === 403, early);
  check('mauvais mot de passe refusé', (await alice.call('login', { email: 'alice@test.fr', password: 'mauvais-mdp-123' })).status === 401);
  const tok = lastLink('alice@test.fr', '/confirmer');
  check('lien de confirmation envoyé', !!tok);
  const intrus = new Client('intrus');
  await intrus.ok('signup', { email: 'alice@test.fr', password: 'motdepasse-intrus' });
  check('confirmation : mot de passe demandé', (await new Client('x').call('confirmEmail', { token: tok })).status === 401);
  check('inscription en double : le mot de passe de l’intrus n’est pas retenu', (await new Client('x').call('confirmEmail', { token: tok, password: 'motdepasse-intrus' })).status === 401);
  await alice.ok('confirmEmail', { token: tok, password: 'motdepasse-solide' });
  check('jeton à usage unique', !!(await new Client('x').call('confirmEmail', { token: tok, password: 'motdepasse-solide' })).error);
  check('l’intrus ne peut pas se connecter', (await intrus.call('login', { email: 'alice@test.fr', password: 'motdepasse-intrus' })).status === 401);
  // L'intrus s'inscrit en premier avec l'adresse de quelqu'un d'autre, qui demande ensuite un lien magique.
  await intrus.ok('signup', { email: 'vic@test.fr', password: 'motdepasse-intrus' });
  await new Client('vic').ok('magicLink', { email: 'vic@test.fr' });
  check('lien magique : pas d’accès direct avant confirmation', lastLink('vic@test.fr', '/lien') === null);
  const vic = new Client('vic');
  await vic.ok('forgotPassword', { email: 'vic@test.fr' });
  await vic.ok('resetPassword', { token: lastLink('vic@test.fr', '/nouveau-mot-de-passe'), password: 'motdepasse-de-vic' });
  check('réinitialisation : le mot de passe de l’intrus est écarté', (await intrus.call('login', { email: 'vic@test.fr', password: 'motdepasse-intrus' })).status === 401);
  const vic2 = new Client('vic2');
  await vic2.ok('login', { email: 'vic@test.fr', password: 'motdepasse-de-vic' });
  await vic.ok('forgotPassword', { email: 'vic@test.fr' });
  const oldReset = lastLink('vic@test.fr', '/nouveau-mot-de-passe');
  check('changement de mot de passe : actuel exigé', (await vic.call('changePassword', { password: 'encore-un-nouveau' })).status === 403);
  await vic.ok('changePassword', { current: 'motdepasse-de-vic', password: 'encore-un-nouveau' });
  check('changement : session en cours gardée, autres fermées', !!(await vic.call('me')).data && (await vic2.call('me')).data === null);
  check('changement : anciens liens annulés', !!(await vic2.call('resetPassword', { token: oldReset, password: 'reprise-du-compte' })).error);
  check('session ouverte après confirmation', (await alice.ok('me')).email === 'alice@test.fr');
  await alice.ok('logout');
  check('déconnexion', (await alice.call('me')).data === null);
  await alice.ok('login', { email: 'alice@test.fr', password: 'motdepasse-solide' });
  check('reconnexion', !!(await alice.ok('me')).userId);
  const dup = await anon.call('signup', { email: 'alice@test.fr', password: 'autre-motdepasse' });
  check('inscription avec une adresse existante : même réponse (pas de fuite)', dup.data?.ok === true);
  check('…et le mot de passe n’a pas changé', !!(await new Client('x').ok('login', { email: 'alice@test.fr', password: 'motdepasse-solide' }).then(() => true)));

  console.log('Profil et validation du dossier');
  check('profil sans charte refusé', !!(await alice.call('saveProfile', PROFILE())).error);
  check('mineur·e refusé·e', !!(await alice.call('saveProfile', { ...PROFILE({ birthdate: '2012-01-01' }), accept_charter: true })).error);
  await alice.ok('saveProfile', { ...PROFILE({ display_name: 'Alice' }), accept_charter: true });
  let me = (await alice.ok('me')).profile;
  check('profil créé en brouillon', me.status === 'draft' && me.role === 'member' && me.verified === false);
  check('rôle non modifiable par le membre', (await alice.ok('saveProfile', { ...PROFILE({ display_name: 'Alice' }), role: 'admin', status: 'active' })).role === 'member');
  check('envoi sans photo refusé', /photo/.test((await alice.call('submitProfile')).error ?? ''));
  check('fichier non JPEG refusé', !!(await alice.upload('photos', {}, new Uint8Array([1, 2, 3, 4]))).error);
  const gps = await alice.upload('photos', {}, JPEG_GPS);
  const served = Buffer.from(await (await alice.raw(`/api/files/photos/${gps.data.path}`)).arrayBuffer());
  check('photo : position GPS retirée par le serveur, orientation gardée', served.length < JPEG_GPS.length && served.includes('Exif') && served.indexOf(Buffer.from([0x88, 0x25])) < 0 && served.indexOf(Buffer.from([0x25, 0x88])) < 0, served.length);
  check('photo : données ajoutées après l’image retirées', !Buffer.from(await (await alice.raw(`/api/files/photos/${(await alice.upload('photos', {}, Buffer.concat([JPEG, Buffer.from('CACHE')]))).data.path}`)).arrayBuffer()).includes('CACHE'));
  for (const x of await alice.ok('myPhotos')) await alice.ok('deletePhoto', { id: x.id });
  const ph = await alice.upload('photos');
  check('photo envoyée en attente', ph.data?.status === 'pending', ph);
  alice.photo = ph.data;
  await alice.ok('saveProfile', { ...PROFILE({ display_name: 'Alice', motivation: 'Court' }) });
  check('motivation trop courte refusée', /une phrase/.test((await alice.call('submitProfile')).error ?? ''));
  await alice.ok('saveProfile', { ...PROFILE({ display_name: 'Alice', relationship_status: 'en_relation', partners_count: 1, partners_informed: 'non' }) });
  check('partenaires non informé·es : refus', /partenaires/.test((await alice.call('submitProfile')).error ?? ''));
  await alice.ok('saveProfile', PROFILE({ display_name: 'Alice' }));
  await alice.ok('submitProfile');
  alice.id = (await alice.ok('me')).userId;
  check('dossier envoyé → en attente', (await alice.ok('me')).profile.status === 'pending');
  check('profil en attente : pas d’accès à la découverte', (await alice.call('discover')).status === 403);
  check('profil en attente : pas d’accès à la communauté', (await alice.call('feed')).status === 403);
  check('pas d’accès à la modération', (await alice.call('modCounts')).status === 403);

  console.log('Premier·e admin et modération des inscriptions');
  const admin = await member('admin@test.fr', { display_name: 'Admin' });
  me = (await admin.ok('me')).profile;
  check('ADMIN_EMAILS : rôle admin et profil validé', me.role === 'admin' && me.status === 'active', me);
  const admin2 = await member('admin2@test.fr', { display_name: 'Admin2' }, { submit: false });
  check('ADMIN_EMAILS : rôle admin dès le brouillon', (await admin2.ok('me')).profile.role === 'admin');
  await admin2.ok('submitProfile');
  me = (await admin2.ok('me')).profile;
  check('ADMIN_EMAILS : profil validé après l’envoi du dossier', me.role === 'admin' && me.status === 'active', me);
  const counts = await admin.ok('modCounts');
  check('file des inscriptions', counts.profiles >= 1, counts);
  const flagged = await member('flag@test.fr', { display_name: 'Flag', bio: 'Je cherche surtout un plan cul sans prise de tête, écris-moi sur snap.' + ' '.repeat(10) });
  const queue = await admin.ok('modProfiles', {});
  const fp = queue.profiles.find((p) => p.id === flagged.id);
  check('signaux automatiques sur le dossier', fp?.review_flags.includes('mots_sexuels') && fp?.review_flags.includes('contact_externe'), fp?.review_flags);
  check('refus sans motif impossible', !!(await admin.call('modReviewProfile', { user: flagged.id, decision: 'refuse' })).error);
  await admin.ok('modReviewProfile', { user: flagged.id, decision: 'refuse', message: 'Ton profil ne correspond pas à la charte (recherche de relations uniquement sexuelles).' });
  check('profil refusé', (await flagged.ok('me')).profile.status === 'refused');
  const notices = await flagged.ok('myNotices');
  check('avis motivé envoyé au membre', notices[0]?.kind === 'refus');
  check('e-mail discret envoyé', /à flag@test\.fr : Un message de l’équipe/.test(log));
  await admin.ok('modReviewProfile', { user: alice.id, decision: 'needs_info', message: 'Peux-tu ajouter une photo où ton visage est visible ?' });
  check('demande de complément', (await alice.ok('me')).profile.status === 'needs_info');
  await alice.ok('submitProfile');
  await admin.ok('modReviewProfile', { user: alice.id, decision: 'approve' });
  me = (await alice.ok('me')).profile;
  check('profil validé', me.status === 'active' && !!me.activated_at);
  check('photos validées avec le profil', (await alice.ok('myPhotos'))[0].status === 'approved');

  const bob = await member('bob@test.fr', { display_name: 'Bob', gender: 'homme', birthdate: '1985-03-03', lat: 45.75, lng: 4.85 });
  const chloe = await member('chloe@test.fr', { display_name: 'Chloé', gender: 'non_binaire', birthdate: '1995-07-07', lat: 45.78, lng: 4.8 });
  const far = await member('far@test.fr', { display_name: 'Loin', city: 'Lille', lat: 50.63, lng: 3.06 });
  const pend = await member('pend@test.fr', { display_name: 'Attente' });
  for (const c of [bob, chloe, far]) await admin.ok('modReviewProfile', { user: c.id, decision: 'approve' });
  const mod = await member('mod@test.fr', { display_name: 'Modo' });
  await admin.ok('modReviewProfile', { user: mod.id, decision: 'approve' });
  await admin.ok('adminSetRole', { user: mod.id, role: 'moderator' });
  check('un·e modérateur·rice ne valide pas son propre profil', !!(await admin.call('modReviewProfile', { user: admin.id, decision: 'approve' })).error);
  check('modérateur·rice : ne peut pas refuser un·e admin', (await mod.call('modReviewProfile', { user: admin.id, decision: 'refuse', message: 'test' })).status === 403);
  check('l’admin garde ses accès', (await admin.call('modCounts')).status === 200);
  check('rôle admin réservé aux admins', (await mod.call('adminSetRole', { user: bob.id, role: 'admin' })).status === 403);

  console.log('Découverte, likes, matchs');
  let found = await alice.ok('discover', { max_km: 50 });
  const ids = found.map((x) => x.id);
  check('découverte : membres proches', ids.includes(bob.id) && ids.includes(chloe.id), ids);
  check('découverte : ni soi, ni trop loin, ni en attente', !ids.includes(alice.id) && !ids.includes(far.id) && !ids.includes(pend.id));
  check('distance arrondie à 5 km', found.every((x) => x.distance_km % 5 === 0) && !('lat' in found[0]) && !('birthdate' in found[0]));
  check('filtre d’âge', !(await alice.ok('discover', { min_age: 18, max_age: 35 })).some((x) => x.id === bob.id));
  check('filtre de genre', (await alice.ok('discover', { genders: ['homme'] })).every((x) => x.gender === 'homme'));
  check('filtre de distance large', (await alice.ok('discover', { max_km: 200 })).length === found.length);
  const anywhere = await alice.ok('discover', { max_km: 0 });
  check('sans limite de distance : les membres lointains apparaissent', anywhere.some((x) => x.id === far.id) && anywhere[anywhere.length - 1].id === far.id);
  await alice.ok('setPreferences', { pref_distance_km: 0 });
  check('préférence « sans limite » enregistrée', (await alice.ok('me')).profile.pref_distance_km === 0);
  await alice.ok('setPreferences', { pref_distance_km: 50 });
  await alice.ok('setPreferences', { pref_looking_for: ['trouple', 'amitie'], pref_genders: ['femme'], pref_situation: 'solo', theme: 'dark' });
  {
    const pr = (await alice.ok('me')).profile;
    check('filtres de découverte et thème mémorisés sur le compte',
      pr.pref_distance_km === 50 && pr.pref_looking_for.join() === 'trouple,amitie' && pr.pref_genders.join() === 'femme' && pr.pref_situation === 'solo' && pr.theme === 'dark', pr);
  }
  await alice.ok('setPreferences', { hidden: false });
  check('les autres réglages ne remettent pas les filtres à zéro', (await alice.ok('me')).profile.pref_looking_for.length === 2);
  check('thème invalide refusé', !!(await alice.call('setPreferences', { theme: 'rose' })).error);
  await alice.ok('setPreferences', { pref_looking_for: [], pref_genders: [], pref_situation: null, theme: null });
  check('photo validée visible par un membre actif', (await alice.file('photos', bob.photo.path)) === 200);
  check('photo invisible sans connexion', (await anon.file('photos', bob.photo.path)) === 404);
  check('photo invisible pour un profil en attente', (await pend.file('photos', bob.photo.path)) === 404);
  check('photo en attente invisible des autres', (await alice.file('photos', pend.photo.path)) === 404);
  check('la modération voit tout', (await mod.file('photos', pend.photo.path)) === 200);

  let r = await alice.ok('like', { id: bob.id });
  check('like sans réciprocité : pas de match', r.matched === false);
  check('profil liké retiré de la découverte', !(await alice.ok('discover')).some((x) => x.id === bob.id));
  r = await bob.ok('like', { id: alice.id });
  check('like réciproque → match', r.matched === true && !!r.match_id);
  const matchId = r.match_id;
  check('liste des matchs', (await alice.ok('matches')).some((m) => m.match_id === matchId));
  await alice.ok('pass', { id: chloe.id });
  check('profil passé masqué 30 jours', !(await alice.ok('discover')).some((x) => x.id === chloe.id));
  const card = await chloe.ok('member', { id: alice.id });
  check('fiche membre sans date de naissance ni coordonnées', card.card.age > 30 && !('birthdate' in card.card) && !('lat' in card.card));

  console.log('Messages');
  const sent = await alice.ok('sendMessage', { id: matchId, body: 'Bonjour Bob !' });
  check('message envoyé', sent.body === 'Bonjour Bob !');
  check('message vide refusé', !!(await alice.call('sendMessage', { id: matchId, body: '   ' })).error);
  check('badge de non-lus', (await bob.ok('badges')).unread === 1);
  let conv = await bob.ok('conversation', { id: matchId });
  check('conversation visible par l’autre', conv.messages.length === 1 && conv.other.display_name === 'Alice');
  check('pas d’accès à la conversation des autres', (await chloe.call('conversation', { id: matchId })).status === 404);
  check('pas d’envoi dans la conversation des autres', (await chloe.call('sendMessage', { id: matchId, body: 'intrusion' })).status === 404);
  await bob.ok('markRead', { id: matchId });
  conv = await alice.ok('conversation', { id: matchId, after: sent.created_at });
  check('accusé de lecture', !!conv.read_up_to && conv.messages.length === 0);
  check('plus de non-lus', (await bob.ok('badges')).unread === 0);

  // Limites de la période d'essai : 20 likes / 24 h et 5 nouvelles conversations / 24 h
  for (let i = 0; i < 20; i++) {
    const id = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    await conn.query("INSERT INTO users (id, email) VALUES (?, ?)", [id, `dummy${i}@test.fr`]);
    await conn.query(
      `INSERT INTO profiles (id, display_name, birthdate, gender, bio, boundaries, city, lat, lng, looking_for, relationship_style, scenario_answer, motivation, review_flags, status, activated_at)
       VALUES (?, ?, '1990-01-01', 'femme', '', '', 'Lyon', 45.7, 4.8, '[]', '[]', '', '', '[]', 'active', UTC_TIMESTAMP())`,
      [id, `Dummy${i}`],
    );
    if (i < 18) await conn.query('INSERT INTO likes (liker_id, liked_id) VALUES (?, ?)', [chloe.id, id]);
  }
  await chloe.ok('like', { id: '00000000-0000-4000-8000-000000000018' });
  await chloe.ok('like', { id: '00000000-0000-4000-8000-000000000019' });
  check('limite de 20 likes par 24 h pendant l’essai', /20 likes/.test((await chloe.call('like', { id: far.id })).error ?? ''));
  for (let i = 0; i < 5; i++) {
    const other = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    const mid = `11111111-0000-4000-8000-${String(i).padStart(12, '0')}`;
    const [a, b] = [chloe.id, other].sort();
    await conn.query('INSERT INTO matches (id, user_a, user_b) VALUES (?, ?, ?)', [mid, a, b]);
    await conn.query('INSERT INTO messages (id, match_id, sender_id, body) VALUES (UUID(), ?, ?, ?)', [mid, chloe.id, 'Salut']);
  }
  const [ca, cb] = [chloe.id, '00000000-0000-4000-8000-000000000007'].sort();
  await conn.query('INSERT INTO matches (id, user_a, user_b) VALUES (?, ?, ?)', ['22222222-0000-4000-8000-000000000000', ca, cb]);
  check('limite de 5 nouvelles conversations par 24 h pendant l’essai', /5 nouvelles/.test((await chloe.call('sendMessage', { id: '22222222-0000-4000-8000-000000000000', body: 'Coucou' })).error ?? ''));
  await conn.query("UPDATE profiles SET activated_at = UTC_TIMESTAMP() - INTERVAL 20 DAY WHERE id = ?", [chloe.id]);
  check('après l’essai, la limite est levée', !(await chloe.call('sendMessage', { id: '22222222-0000-4000-8000-000000000000', body: 'Coucou' })).error);
  await conn.query('DELETE FROM users WHERE email LIKE ?', ['dummy%']);

  console.log('Partenaires');
  check('lien vers soi impossible', !!(await alice.call('requestPartnerLink', { id: alice.id })).error);
  await alice.ok('requestPartnerLink', { id: chloe.id, label: 'partenaire' });
  check('doublon de lien refusé', !!(await chloe.call('requestPartnerLink', { id: alice.id })).error);
  const link = (await alice.ok('myPartnerLinks'))[0];
  check('l’auteur·e ne peut pas accepter sa propre demande', !!(await alice.call('acceptPartnerLink', { id: link.id })).error);
  check('lien non affiché avant acceptation', (await bob.ok('member', { id: alice.id })).partners.length === 0);
  await chloe.ok('acceptPartnerLink', { id: link.id });
  check('lien affiché sur le profil après acceptation', (await bob.ok('member', { id: alice.id })).partners.some((p) => p.partner_id === chloe.id));

  console.log('Communauté');
  const { groups } = await alice.ok('groups');
  check('groupes créés', groups.length === 16);
  await alice.ok('joinGroup', { id: groups[0].id });
  check('adhésion à un groupe', (await alice.ok('groups')).mine.includes(groups[0].id));
  const img = await alice.upload('community');
  const post = await alice.ok('createPost', { body: 'Comment gérez-vous les agendas partagés ?', group: groups[0].id, image_path: img.data.path });
  check('image d’un autre membre refusée', !!(await bob.call('createPost', { body: 'x', image_path: img.data.path })).error);
  check('fil : publication visible', (await bob.ok('feed')).some((p) => p.id === post.id));
  check('fil du groupe', (await bob.ok('feed', { group: groups[0].id })).some((p) => p.id === post.id));
  check('image de publication visible des membres', (await bob.file('community', img.data.path)) === 200);
  await bob.ok('addComment', { post: post.id, body: 'Un agenda partagé en ligne, ça aide beaucoup.' });
  await bob.ok('react', { post: post.id });
  let fp2 = (await alice.ok('feed')).find((p) => p.id === post.id);
  check('commentaire et réaction comptés', fp2.comments === 1 && fp2.reactions === 1);
  check('suppression du post d’autrui impossible', !!(await bob.call('deletePost', { id: post.id })).error);
  check('auto-signalement impossible', !!(await alice.call('report', { type: 'post', id: post.id, reason: 'spam' })).error);
  await bob.ok('report', { type: 'post', id: post.id, reason: 'spam' });
  await chloe.ok('report', { type: 'post', id: post.id, reason: 'spam' });
  check('2 signalements : toujours visible', (await bob.ok('feed')).some((p) => p.id === post.id));
  await mod.ok('report', { type: 'post', id: post.id, reason: 'autre', details: 'Hors sujet ?' });
  check('3 personnes différentes : masqué automatiquement', !(await bob.ok('feed')).some((p) => p.id === post.id));
  for (const rep of (await mod.ok('modReports')).filter((x) => x.target_id === post.id)) await mod.ok('modResolveReport', { id: rep.id, status: 'dismissed', resolution: 'Rien d’anormal' });
  check('classé sans suite : remis en ligne', (await bob.ok('feed')).some((p) => p.id === post.id));
  check('auteur·rice du signalement informé·e du classement', (await chloe.ok('myNotices')).some((n) => n.kind === 'signalement'));
  const post2 = await bob.ok('createPost', { body: 'Contenu problématique' });
  await alice.ok('report', { type: 'post', id: post2.id, reason: 'menace' });
  check('menace : masquage immédiat', !(await chloe.ok('feed')).some((p) => p.id === post2.id));
  const rep2 = (await mod.ok('modReports')).find((x) => x.target_id === post2.id);
  check('gravité 4 en tête de file', rep2.severity === 4);
  await mod.ok('modRemoveContent', { type: 'post', id: post2.id, message: 'Menace : contenu retiré.', report: rep2.id });
  check('contenu retiré + avis à l’auteur', (await bob.ok('myNotices')).some((n) => n.kind === 'contenu_retire'));

  console.log('Signalement d’un profil, sanctions et recours');
  await alice.ok('report', { type: 'profile', id: bob.id, reason: 'insistance', details: 'Il insiste après un refus.' });
  const rep3 = (await mod.ok('modReports')).find((x) => x.target_id === bob.id);
  check('instantané de la conversation joint au signalement', rep3.snapshot.conversation.length === 1 && rep3.snapshot.conversation[0].from === 'signalant');
  check('sanction sans motif impossible', !!(await mod.call('modSanction', { user: bob.id, kind: 'suspension' })).error);
  check('un·e modérateur·rice ne sanctionne pas un admin', !!(await mod.call('modSanction', { user: admin.id, kind: 'avertissement', message: 'test' })).error);
  await mod.ok('modSanction', { user: bob.id, kind: 'suspension', days: 7, message: 'Insistance après un refus.', report: rep3.id });
  check('suspension effective', (await bob.ok('me')).profile.status === 'suspended');
  check('membre suspendu : plus d’accès', (await bob.call('discover')).status === 403);
  check('membre suspendu : masqué de la découverte', !(await alice.ok('discover', { max_km: 200 })).some((x) => x.id === bob.id));
  check('signalement résolu par la sanction', !(await mod.ok('modReports')).some((x) => x.id === rep3.id));
  check('auteur·rice du signalement informé·e, sans détail de la sanction', (await alice.ok('myNotices')).some((n) => n.kind === 'signalement' && !n.message.includes('suspension')));
  const susp = (await bob.ok('myNotices')).find((n) => n.kind === 'suspension');
  check('recours trop court refusé', !!(await bob.call('appealNotice', { id: susp.id, text: 'non' })).error);
  await bob.ok('appealNotice', { id: susp.id, text: 'Je reconnais avoir insisté, je ne recommencerai pas.' });
  check('un seul recours par décision', !!(await bob.call('appealNotice', { id: susp.id, text: 'Encore une fois s’il vous plaît.' })).error);
  check('recours dans la file', (await mod.ok('modCounts')).appeals === 1);
  await mod.ok('modAnswerAppeal', { id: susp.id, accept: true, answer: 'Recours accepté, merci pour ta réponse.' });
  check('recours accepté : compte réactivé', (await bob.ok('me')).profile.status === 'active');
  await conn.query("UPDATE profiles SET status = 'suspended', suspended_until = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE id = ?", [bob.id]);
  check('fin de suspension levée automatiquement', (await bob.ok('me')).profile.status === 'active');
  const file = await mod.ok('modMemberFile', { user: bob.id });
  check('dossier du membre', file.reports_received.length === 2 && file.log.length >= 2 && file.profile.email === 'bob@test.fr');
  check('recherche de membres', (await mod.ok('modSearch', { query: 'Bo' })).some((x) => x.id === bob.id));

  console.log('Blocage');
  await bob.ok('block', { id: alice.id });
  check('blocage : match supprimé', !(await alice.ok('matches')).some((m) => m.match_id === matchId));
  check('blocage : plus de fiche', (await alice.ok('member', { id: bob.id })) === null);
  check('blocage : photo inaccessible', (await alice.file('photos', bob.photo.path)) === 404);
  check('blocage : publications masquées', !(await alice.ok('feed')).some((p) => p.author_id === bob.id));
  check('liste de blocage', (await bob.ok('myBlocks')).some((b) => b.blocked_id === alice.id));
  await bob.ok('unblock', { id: alice.id });
  check('déblocage', (await alice.ok('member', { id: bob.id })) !== null);

  console.log('Vérification par selfie');
  const req = await alice.ok('requestVerification');
  check('geste demandé', !!req.gesture);
  await alice.upload('verifications', { request: req.id });
  const vq = await mod.ok('modVerifications');
  const v = vq.requests.find((x) => x.user_id === alice.id);
  check('selfie dans la file', !!v?.path);
  check('selfie invisible des autres membres', (await bob.file('verifications', v.path)) === 404);
  await mod.ok('modReviewVerification', { id: v.id, approve: true });
  check('profil vérifié', (await alice.ok('me')).profile.verified === true);
  check('selfie supprimé après décision', (await mod.file('verifications', v.path)) === 404);

  console.log('Bannissement');
  await mod.ok('modSanction', { user: far.id, kind: 'bannissement', message: 'Faux profil.' });
  check('banni·e : session fermée', (await far.call('me')).data === null);
  check('banni·e : ne peut plus se reconnecter à l’app', (await far.ok('login', { email: 'far@test.fr', password: 'motdepasse-solide' }).then(() => far.call('discover'))).status === 403);

  console.log('Mot de passe oublié et lien magique');
  await anon.ok('forgotPassword', { email: 'chloe@test.fr' });
  check('mot de passe oublié : adresse inconnue, même réponse', (await anon.call('forgotPassword', { email: 'inconnu@test.fr' })).data?.ok === true);
  const c2 = new Client('chloe2');
  await c2.ok('resetPassword', { token: lastLink('chloe@test.fr', '/nouveau-mot-de-passe'), password: 'nouveau-motdepasse' });
  check('nouveau mot de passe actif', (await new Client('c3').call('login', { email: 'chloe@test.fr', password: 'nouveau-motdepasse' })).data?.ok === true);
  check('anciennes sessions fermées', (await chloe.call('me')).data === null);
  await anon.ok('magicLink', { email: 'chloe@test.fr' });
  const c4 = new Client('c4');
  await c4.ok('magicLogin', { token: lastLink('chloe@test.fr', '/lien') });
  check('connexion par lien magique', (await c4.ok('me')).email === 'chloe@test.fr');
  let limited = false;
  for (let i = 0; i < 12 && !limited; i++) limited = (await anon.call('login', { email: 'cible@test.fr', password: 'essai-numero-' + i })).status === 429;
  check('limitation des tentatives de connexion', limited);

  console.log('RGPD et conservation');
  const exp = await c4.ok('exportData');
  check('export complet', exp.compte.email === 'chloe@test.fr' && Array.isArray(exp.matchs) && Array.isArray(exp.liens_partenaires) && exp.profil.display_name === 'Chloé');
  check('tâche de conservation : secret requis', (await fetch(`${BASE}/api/cron?secret=faux`)).status === 403);
  const cron = await (await fetch(`${BASE}/api/cron?secret=secret-de-test`)).json();
  check('tâche de conservation exécutée', typeof cron.comptes_supprimes === 'number', cron);
  await conn.query("UPDATE reports SET handled_at = UTC_TIMESTAMP() - INTERVAL 13 MONTH WHERE id = ?", [rep3.id]);
  const cron2 = await (await fetch(`${BASE}/api/cron?secret=secret-de-test`)).json();
  const [[oldRep]] = await conn.query('SELECT COUNT(*) AS n FROM reports WHERE id = ?', [rep3.id]);
  check('signalement traité depuis plus d’un an effacé', cron2.signalements >= 1 && Number(oldRep.n) === 0, cron2);
  const [[u1]] = await conn.query("SELECT COUNT(*) AS n FROM reports WHERE target_user_id = ? OR reporter_id = ?", [alice.id, alice.id]);
  check('des signalements concernent Alice avant suppression', Number(u1.n) > 0);
  const addReport = (id, reporter, target, severity) =>
    conn.query("INSERT INTO reports (id, reporter_id, target_type, target_id, target_user_id, reason, details, severity, snapshot) VALUES (?, ?, 'profile', ?, ?, 'autre', 'précision', ?, ?)", [
      id, reporter, target, target, severity, JSON.stringify({ bio: 'BIO-CIBLE', conversation: [{ from: 'signalant', body: 'MSG-SIGNALANT' }, { from: 'signale', body: 'MSG-SIGNALE' }] }),
    ]);
  const repIds = ['1', '2', '3'].map((x) => `${x}0000000-0000-4000-8000-000000000000`);
  await addReport(repIds[0], bob.id, alice.id, 2);
  await addReport(repIds[1], bob.id, alice.id, 4);
  await addReport(repIds[2], alice.id, bob.id, 2);
  await alice.ok('deleteAccount');
  const [reps] = await conn.query('SELECT * FROM reports WHERE id IN (?, ?, ?) ORDER BY id', repIds);
  check('signalement ordinaire vidé à la suppression du compte', reps[0].snapshot === '{}' && reps[0].details === '' && reps[0].target_id !== alice.id && reps[0].status === 'dismissed', reps[0]);
  check('signalement grave ouvert conservé jusqu’à traitement', reps[1].status === 'open' && reps[1].snapshot.includes('MSG-SIGNALE'));
  check('messages du compte supprimé retirés de ses signalements', !reps[2].snapshot.includes('MSG-SIGNALANT') && reps[2].snapshot.includes('MSG-SIGNALE'));
  await mod.ok('modResolveReport', { id: repIds[1], status: 'resolved', resolution: 'Traité' });
  await fetch(`${BASE}/api/cron?secret=secret-de-test`);
  const [[after]] = await conn.query('SELECT snapshot, status FROM reports WHERE id = ?', [repIds[1]]);
  check('signalement grave vidé une fois traité', after.snapshot === '{}' && after.status === 'resolved', after);
  check('compte supprimé', (await alice.call('me')).data === null);
  const [[left]] = await conn.query('SELECT COUNT(*) AS n FROM users WHERE email = ?', ['alice@test.fr']);
  check('données effacées en base', Number(left.n) === 0);
  check('photos effacées du disque', (await mod.file('photos', alice.photo.path)) === 404);
  check('publications effacées', !(await bob.ok('feed')).some((p) => p.id === post.id));
} catch (e) {
  failures.push(String(e));
  console.error(e);
} finally {
  server.kill();
  await conn.end();
}

if (/Error|error/.test(log) && process.env.SHOW_LOG) console.log(log);
console.log(`\n${passed} vérifications réussies, ${failures.length} échec(s).`);
if (failures.length) {
  console.log(log.split('\n').filter((l) => /error|Error/.test(l)).slice(0, 20).join('\n'));
  process.exit(1);
}
