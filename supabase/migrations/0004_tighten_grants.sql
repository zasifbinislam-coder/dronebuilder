-- Supabase gives the anon and authenticated roles broad default privileges on new tables, and row-level security
-- is then the only guard. Take away what the app never needs, so a mistake in a policy cannot expose more.
revoke all on public.profiles, public.builds, public.motors, public.motor_tests from anon;
grant select on public.builds, public.motors, public.motor_tests to anon;           -- public shared builds and the motor library

revoke all on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;                    -- rows are created by the signup trigger only

revoke all on public.builds from authenticated;
grant select, insert, update (name, mode, value, state, is_public), delete on public.builds to authenticated;   -- not user_id, slug, created_at

revoke all on public.motors, public.motor_tests from authenticated;
grant select, insert, update, delete on public.motors, public.motor_tests to authenticated;                     -- policies limit writes to admins
