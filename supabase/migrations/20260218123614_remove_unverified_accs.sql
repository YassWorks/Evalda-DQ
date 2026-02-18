-- remove unverified accounts every hour
create extension if not exists pg_cron;

select cron.schedule (
    'cleanup-unverified', '0 * * * *', $$
    delete from auth.users
    where
        email_confirmed_at is null
        and created_at < now() - interval '1 hour' $$
);
