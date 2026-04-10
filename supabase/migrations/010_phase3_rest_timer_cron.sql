-- Migration 010 - pg_cron + pg_net dispatcher for rest timer notifications.
-- Requires pg_cron + pg_net extensions. If either extension is unavailable on
-- the Supabase project, this migration fails fast instead of silently disabling
-- timer notifications.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- App settings read by the cron job. Configure after deploy:
-- ALTER DATABASE postgres SET app.telegram_notify_url = 'https://<ref>.supabase.co/functions/v1/telegram-notify';
-- ALTER DATABASE postgres SET app.service_role_key = '<SERVICE_ROLE_JWT>';

SELECT cron.schedule(
    'rest_timer_dispatcher',
    '* * * * *',
    $$
      SELECT net.http_post(
        url := current_setting('app.telegram_notify_url', true),
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', concat('Bearer ', current_setting('app.service_role_key', true))
        ),
        body := jsonb_build_object(
          'timer_id', rt.id,
          'user_id', rt.user_id,
          'session_id', rt.session_id
        )
      )
      FROM public.rest_timers rt
      WHERE rt.expires_at <= NOW()
        AND rt.notified_at IS NULL
        AND rt.skipped_at IS NULL
      LIMIT 50;
    $$
);
