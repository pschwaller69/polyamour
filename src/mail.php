<?php
declare(strict_types=1);

// Envoi simple via mail() du serveur o2switch (expéditeur sur le domaine hébergé).
function send_mail(string $to, string $subject, string $body): bool
{
    $from = (string)cfg('mail_from', 'contact@polyamou.re');
    $headers = [
        'From' => 'Polyamour <' . $from . '>',
        'Reply-To' => $from,
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => '8bit',
    ];
    $ok = mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $body, $headers, '-f' . $from);
    if (!$ok || cfg('env') === 'dev') {
        @file_put_contents(APP_DIR . '/storage/mail.log', date('c') . " to=$to ok=" . (int)$ok . " subject=$subject\n$body\n\n", FILE_APPEND);
    }
    return $ok;
}
