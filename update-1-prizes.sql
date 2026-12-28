-- Run this once in Supabase > SQL Editor if you made your tables before 28 Dec, 11 AM.
-- It adds one column that remembers which friend gave a prize. Nothing is deleted.
alter table activities add column if not exists given_by text;

-- Tell Supabase's API to notice the new column straight away
notify pgrst, 'reload schema';
