-- =====================================================================
-- Nommer le premier administrateur (à faire une seule fois).
-- 1. Crée ton compte sur le site et remplis ton profil jusqu'à l'envoi du dossier.
-- 2. Remplace l'adresse ci-dessous par la tienne et exécute ce script
--    dans l'éditeur SQL de Supabase.
-- Ensuite, tu nommes les autres modérateurs depuis l'espace modération
-- (Membres > dossier du membre > Rôle).
-- =====================================================================
update public.profiles p
set role = 'admin',
    status = 'active',
    activated_at = coalesce(p.activated_at, now())
from auth.users u
where u.id = p.id
  and u.email = 'ton-adresse@exemple.fr';
