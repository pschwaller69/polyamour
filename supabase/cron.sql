-- =====================================================================
-- Tâches planifiées (à exécuter une fois dans l'éditeur SQL de Supabase,
-- après avoir activé l'extension pg_cron : Database > Extensions > pg_cron)
-- =====================================================================

-- Durées de conservation (RGPD) : tous les jours à 3 h 15 (UTC)
select cron.schedule('polyamour-retention', '15 3 * * *', $$ select public.purge_retention(); $$);

-- Pour vérifier : select * from cron.job;
-- Pour arrêter : select cron.unschedule('polyamour-retention');
