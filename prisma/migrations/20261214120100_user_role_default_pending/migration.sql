-- New signups have no access until an admin assigns a role (existing users keep theirs).
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'PENDING';
