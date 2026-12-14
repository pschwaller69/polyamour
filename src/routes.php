<?php
declare(strict_types=1);

// ---------- Pages publiques ----------

function page_home(): void
{
    if ($u = current_user()) redirect(onboarding_route($u) ?? '/accueil');
    render('home', [], 'Polyamour – rencontres polyamoureuses sérieuses');
}

function page_charter_public(): void
{
    render('charter_public', [], 'La charte');
}

function page_version(): void
{
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    $deploy = @file_get_contents(APP_DIR . '/storage/deploy.txt');
    echo json_encode(['version' => APP_VERSION, 'deploy' => $deploy ? trim($deploy) : null]);
}

// ---------- Compte ----------

function page_register(): void
{
    if (current_user()) redirect('/');
    $err = [];
    $v = ['email' => '', 'birthdate' => ''];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $v['email'] = mb_strtolower(trim((string)($_POST['email'] ?? '')));
        $v['birthdate'] = (string)($_POST['birthdate'] ?? '');
        $pw = (string)($_POST['password'] ?? '');
        if (!filter_var($v['email'], FILTER_VALIDATE_EMAIL)) $err[] = 'Adresse e-mail invalide.';
        $d = DateTime::createFromFormat('!Y-m-d', $v['birthdate']);
        if (!$d) $err[] = 'Date de naissance invalide.';
        elseif (age_from($v['birthdate']) < 18) $err[] = 'Polyamour est réservé aux personnes majeures.';
        elseif (age_from($v['birthdate']) > 110) $err[] = 'Date de naissance invalide.';
        if (mb_strlen($pw) < 10) $err[] = 'Le mot de passe doit faire au moins 10 caractères.';
        if (empty($_POST['adult'])) $err[] = 'Vous devez déclarer avoir 18 ans ou plus.';
        if (too_many_attempts()) $err[] = 'Trop de tentatives, réessayez dans 15 minutes.';
        if (!$err) {
            record_attempt();
            $exists = q1('SELECT id FROM users WHERE email = ?', [$v['email']]);
            if ($exists) {
                // Ne pas révéler qu'un compte existe : même message que pour une inscription réussie.
                send_mail($v['email'], 'Votre compte Polyamour', "Bonjour,\n\nQuelqu'un a tenté de créer un compte Polyamour avec cette adresse, qui en a déjà un.\nSi c'est vous, connectez-vous : " . url('/connexion') . "\n\nSinon, ignorez ce message.");
                flash('Si cette adresse est valide, un e-mail de confirmation vient de vous être envoyé.');
                redirect('/connexion');
            }
            $token = bin2hex(random_bytes(32));
            q('INSERT INTO users (email, password_hash, birthdate, email_token) VALUES (?, ?, ?, ?)',
                [$v['email'], password_hash($pw, PASSWORD_DEFAULT), $v['birthdate'], hash('sha256', $token)]);
            $user = q1('SELECT * FROM users WHERE email = ?', [$v['email']]);
            send_verification($v['email'], $token);
            login_user($user);
            redirect('/verifier-email');
        }
    }
    render('register', ['err' => $err, 'v' => $v], 'Inscription');
}

function send_verification(string $email, string $token): void
{
    send_mail($email, 'Confirmez votre adresse – Polyamour',
        "Bonjour,\n\nPour confirmer votre adresse et poursuivre votre inscription sur Polyamour, ouvrez ce lien :\n"
        . url('/confirmer?t=' . $token) . "\n\nSi vous n'êtes pas à l'origine de cette inscription, ignorez ce message.\n\nL'équipe Polyamour");
}

function page_verify_wait(): void
{
    $u = require_login();
    if ($u['status'] !== 'email_pending') redirect('/');
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $last = $_SESSION['resent_at'] ?? 0;
        if (time() - $last > 120) {
            $token = bin2hex(random_bytes(32));
            q('UPDATE users SET email_token = ? WHERE id = ?', [hash('sha256', $token), $u['id']]);
            send_verification($u['email'], $token);
            $_SESSION['resent_at'] = time();
            flash('Un nouvel e-mail vient de partir.');
        } else {
            flash('Patientez deux minutes avant de redemander un e-mail.', 'warn');
        }
        redirect('/verifier-email');
    }
    render('verify_wait', ['u' => $u], 'Confirmez votre e-mail');
}

function page_confirm(): void
{
    $t = (string)($_GET['t'] ?? '');
    $u = $t ? q1('SELECT * FROM users WHERE email_token = ? AND status = ?', [hash('sha256', $t), 'email_pending']) : null;
    if (!$u) {
        render('message', ['heading' => 'Lien invalide', 'text' => 'Ce lien a expiré ou a déjà servi. Connectez-vous pour en recevoir un nouveau.'], 'Lien invalide');
        return;
    }
    q("UPDATE users SET status = 'onboarding', email_token = NULL, email_verified_at = NOW() WHERE id = ?", [$u['id']]);
    login_user($u);
    flash('Adresse confirmée. Continuons !', 'ok');
    redirect('/charte');
}

function page_login(): void
{
    if (current_user()) redirect('/');
    $err = null;
    $email = '';
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $email = mb_strtolower(trim((string)($_POST['email'] ?? '')));
        if (too_many_attempts()) {
            $err = 'Trop de tentatives, réessayez dans 15 minutes.';
        } else {
            $u = q1('SELECT * FROM users WHERE email = ?', [$email]);
            if ($u && password_verify((string)($_POST['password'] ?? ''), $u['password_hash'])) {
                if (in_array($u['status'], ['banned', 'suspended'], true)) {
                    $err = 'Ce compte est suspendu. Écrivez à ' . cfg('mail_from') . ' pour en savoir plus.';
                } else {
                    if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
                        q('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash($_POST['password'], PASSWORD_DEFAULT), $u['id']]);
                    }
                    login_user($u);
                    redirect('/');
                }
            } else {
                record_attempt();
                $err = 'Adresse ou mot de passe incorrect.';
            }
        }
    }
    render('login', ['err' => $err, 'email' => $email], 'Connexion');
}

function page_logout(): void
{
    logout();
    redirect('/');
}

// ---------- Parcours d'inscription ----------

function onboarding_guard(string $step): array
{
    $u = require_login();
    $next = onboarding_route($u);
    $order = ['/verifier-email', '/charte', '/questionnaire', '/profil', '/envoyer'];
    // On peut revenir sur une étape déjà faite, pas sauter une étape à venir.
    if ($next !== null && array_search($step, $order, true) > array_search($next, $order, true)) redirect($next);
    if ($u['status'] === 'email_pending') redirect('/verifier-email');
    return $u;
}

function page_charter(): void
{
    $u = onboarding_guard('/charte');
    $err = null;
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $ok = true;
        for ($i = 1; $i <= 5; $i++) $ok = $ok && !empty($_POST["c$i"]);
        if (!$ok || empty($_POST['consent'])) {
            $err = 'Chaque engagement et le consentement doivent être cochés pour continuer.';
        } else {
            q('UPDATE users SET charter_accepted_at = NOW(), sensitive_consent_at = NOW() WHERE id = ?', [$u['id']]);
            redirect('/questionnaire');
        }
    }
    render('charter', ['err' => $err, 'u' => $u], 'La charte');
}

function page_questionnaire(): void
{
    $u = onboarding_guard('/questionnaire');
    $v = q1('SELECT * FROM intentions WHERE user_id = ?', [$u['id']]) ?? [
        'seeks' => '', 'situation' => 'solo', 'partners_count' => 0, 'partners_informed' => 'sans_objet',
        'scenario_answer' => '', 'experience' => '',
    ];
    $err = [];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $seeks = array_values(array_intersect(array_keys(SEEKS), (array)($_POST['seeks'] ?? [])));
        $v = [
            'seeks' => implode(',', $seeks),
            'situation' => ($_POST['situation'] ?? '') === 'en_relation' ? 'en_relation' : 'solo',
            'partners_count' => max(0, min(20, (int)($_POST['partners_count'] ?? 0))),
            'partners_informed' => in_array($_POST['partners_informed'] ?? '', ['oui', 'non'], true) ? $_POST['partners_informed'] : 'sans_objet',
            'scenario_answer' => trim((string)($_POST['scenario_answer'] ?? '')),
            'experience' => trim((string)($_POST['experience'] ?? '')),
        ];
        if (!$seeks) $err[] = 'Dites-nous ce que vous cherchez.';
        if ($v['situation'] === 'en_relation') {
            if ($v['partners_count'] < 1) $err[] = 'Indiquez combien de partenaires vous avez.';
            if ($v['partners_informed'] === 'sans_objet') $err[] = 'Indiquez si vos partenaires sont au courant.';
        } else {
            $v['partners_count'] = 0;
            $v['partners_informed'] = 'sans_objet';
        }
        if (mb_strlen($v['scenario_answer']) < 30) $err[] = 'Répondez à la mise en situation en quelques phrases (30 caractères minimum).';
        if (mb_strlen($v['experience']) < 150) $err[] = 'Parlez de votre expérience en 150 caractères minimum (' . mb_strlen($v['experience']) . ' pour l’instant).';
        if (!$err) {
            q('REPLACE INTO intentions (user_id, seeks, situation, partners_count, partners_informed, scenario_answer, experience) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [$u['id'], $v['seeks'], $v['situation'], $v['partners_count'], $v['partners_informed'], $v['scenario_answer'], $v['experience']]);
            redirect('/profil');
        }
    }
    render('questionnaire', ['v' => $v, 'err' => $err], 'Vos intentions');
}

function page_profile(): void
{
    $u = onboarding_guard('/profil');
    $v = q1('SELECT * FROM profiles WHERE user_id = ?', [$u['id']]) ?? ['pseudo' => '', 'city' => '', 'gender' => '', 'bio' => '', 'invisible' => 0];
    $err = [];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $v = [
            'pseudo' => trim((string)($_POST['pseudo'] ?? '')),
            'city' => trim((string)($_POST['city'] ?? '')),
            'gender' => trim((string)($_POST['gender'] ?? '')),
            'bio' => trim((string)($_POST['bio'] ?? '')),
            'invisible' => empty($_POST['invisible']) ? 0 : 1,
        ];
        if (!preg_match('/^[\p{L}\p{N} ._-]{2,40}$/u', $v['pseudo'])) $err[] = 'Prénom ou pseudo : 2 à 40 caractères, lettres, chiffres, espace, point, tiret.';
        if (mb_strlen($v['city']) < 2 || mb_strlen($v['city']) > 80) $err[] = 'Indiquez votre ville.';
        if (mb_strlen($v['gender']) > 40) $err[] = 'Genre : 40 caractères maximum.';
        if (mb_strlen($v['bio']) < 100) $err[] = 'Présentation : 100 caractères minimum (' . mb_strlen($v['bio']) . ' pour l’instant).';
        if (!$err) {
            q('REPLACE INTO profiles (user_id, pseudo, city, gender, bio, invisible) VALUES (?, ?, ?, ?, ?, ?)',
                [$u['id'], $v['pseudo'], $v['city'], $v['gender'] ?: null, $v['bio'], $v['invisible']]);
            if ($u['status'] === 'active') {
                flash('Profil mis à jour.', 'ok');
                redirect('/accueil');
            }
            redirect('/envoyer');
        }
    }
    render('profile', ['v' => $v, 'err' => $err, 'u' => $u], 'Votre profil');
}

function page_submit(): void
{
    $u = onboarding_guard('/envoyer');
    if (!in_array($u['status'], ['onboarding', 'needs_info'], true)) redirect('/accueil');
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        q("UPDATE users SET status = 'pending_review', submitted_at = NOW() WHERE id = ?", [$u['id']]);
        q("INSERT INTO moderation_log (user_id, action) VALUES (?, 'submitted')", [$u['id']]);
        flash('Merci ! Votre profil est envoyé en validation. Réponse sous 48 h par e-mail.', 'ok');
        redirect('/accueil');
    }
    render('submit', [
        'u' => $u,
        'i' => q1('SELECT * FROM intentions WHERE user_id = ?', [$u['id']]),
        'p' => q1('SELECT * FROM profiles WHERE user_id = ?', [$u['id']]),
    ], 'Vérifier et envoyer');
}

// ---------- Espace membre ----------

function page_dashboard(): void
{
    $u = require_login();
    if ($r = onboarding_route($u)) redirect($r);
    render('dashboard', ['u' => $u, 'p' => q1('SELECT * FROM profiles WHERE user_id = ?', [$u['id']])], 'Accueil');
}

function page_settings(): void
{
    $u = require_login();
    render('settings', ['u' => $u], 'Paramètres');
}

function page_export(): void
{
    $u = require_login();
    $data = [
        'compte' => array_diff_key($u, array_flip(['password_hash', 'email_token', 'moderation_note'])),
        'intentions' => q1('SELECT * FROM intentions WHERE user_id = ?', [$u['id']]),
        'profil' => q1('SELECT * FROM profiles WHERE user_id = ?', [$u['id']]),
        'exporte_le' => date('c'),
    ];
    header('Content-Type: application/json; charset=utf-8');
    header('Content-Disposition: attachment; filename="polyamour-mes-donnees.json"');
    echo json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
}

function page_delete(): void
{
    $u = require_login();
    if (!password_verify((string)($_POST['password'] ?? ''), $u['password_hash'])) {
        flash('Mot de passe incorrect : compte non supprimé.', 'warn');
        redirect('/parametres');
    }
    q('DELETE FROM users WHERE id = ?', [$u['id']]);
    logout();
    flash('Votre compte et vos données ont été supprimés.', 'ok');
    redirect('/');
}

// ---------- Modération ----------

function page_mod_queue(): void
{
    require_role('moderator', 'admin');
    $rows = q("SELECT u.id, u.email, u.birthdate, u.status, u.submitted_at, p.pseudo, p.city
               FROM users u LEFT JOIN profiles p ON p.user_id = u.id
               WHERE u.status IN ('pending_review') ORDER BY u.submitted_at")->fetchAll();
    $counts = q('SELECT status, COUNT(*) n FROM users GROUP BY status')->fetchAll(PDO::FETCH_KEY_PAIR);
    render('moderation/queue', ['rows' => $rows, 'counts' => $counts], 'Modération');
}

function page_mod_member(): void
{
    require_role('moderator', 'admin');
    $id = (int)($_GET['id'] ?? 0);
    $m = q1('SELECT * FROM users WHERE id = ?', [$id]) ?? not_found();
    render('moderation/member', [
        'm' => $m,
        'i' => q1('SELECT * FROM intentions WHERE user_id = ?', [$id]),
        'p' => q1('SELECT * FROM profiles WHERE user_id = ?', [$id]),
        'log' => q('SELECT l.*, p.pseudo AS mod_pseudo FROM moderation_log l LEFT JOIN profiles p ON p.user_id = l.moderator_id WHERE l.user_id = ? ORDER BY l.id DESC', [$id])->fetchAll(),
    ], 'Dossier membre');
}

function page_mod_decision(): void
{
    $mod = require_role('moderator', 'admin');
    $id = (int)($_POST['id'] ?? 0);
    $m = q1('SELECT * FROM users WHERE id = ?', [$id]) ?? not_found();
    $note = trim((string)($_POST['note'] ?? ''));
    $action = (string)($_POST['action'] ?? '');
    $map = [
        'approve' => ['active', "Bonne nouvelle : votre profil Polyamour est validé.\n\nBienvenue ! Connectez-vous : " . url('/connexion')],
        'needs_info' => ['needs_info', "Votre profil Polyamour a besoin d'un complément avant validation :\n\n%s\n\nConnectez-vous pour le compléter : " . url('/connexion')],
        'refuse' => ['refused', "Votre profil Polyamour n'a pas été validé.\n\nMotif : %s\n\nVous pouvez contester cette décision en répondant à ce message."],
        'suspend' => ['suspended', "Votre compte Polyamour est suspendu.\n\nMotif : %s\n\nVous pouvez contester cette décision en répondant à ce message."],
        'ban' => ['banned', "Votre compte Polyamour est fermé.\n\nMotif : %s\n\nVous pouvez contester cette décision en répondant à ce message."],
        'note' => [null, null],
    ];
    if (!isset($map[$action])) not_found();
    if ($action !== 'approve' && $note === '') {
        flash('Un motif est obligatoire (il est envoyé au membre, sauf pour une note interne).', 'warn');
        redirect('/moderation/membre?id=' . $id);
    }
    [$status, $mail] = $map[$action];
    if ($status) {
        $trial = $action === 'approve' && !$m['reviewed_at'] ? ', trial_until = NOW() + INTERVAL 14 DAY' : '';
        q("UPDATE users SET status = ?, reviewed_at = NOW(), moderation_note = ? $trial WHERE id = ?", [$status, $note ?: null, $id]);
        send_mail($m['email'], 'Votre profil Polyamour', "Bonjour,\n\n" . sprintf($mail, $note) . "\n\nL'équipe Polyamour");
    }
    q('INSERT INTO moderation_log (user_id, moderator_id, action, note) VALUES (?, ?, ?, ?)', [$id, $mod['id'], $action, $note ?: null]);
    flash('Décision enregistrée.', 'ok');
    redirect($action === 'note' ? '/moderation/membre?id=' . $id : '/moderation');
}
