-- The calculator needs the prop diameter in inches to find tests near a build, plus the maker's note.
alter table public.motor_tests add column prop_in numeric check (prop_in > 0);
alter table public.motor_tests add column note text;
create index motor_tests_prop_in_idx on public.motor_tests (prop_in);
