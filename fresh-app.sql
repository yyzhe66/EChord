-- Fresh machine only. Create the SQL login echord_app in SSMS first.
USE EChord;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
SET XACT_ABORT ON;
BEGIN TRAN;
IF USER_ID(N'echord_app') IS NULL CREATE USER echord_app FOR LOGIN echord_app;
GRANT SELECT,INSERT ON dbo.users TO echord_app;
GRANT SELECT ON dbo.songs TO echord_app;
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.users') AND name='UX_users_email_not_null')
CREATE UNIQUE INDEX UX_users_email_not_null ON dbo.users(email) WHERE email IS NOT NULL;
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.play_history') AND name='IX_play_history_song_time')
CREATE INDEX IX_play_history_song_time ON dbo.play_history(song_id,played_at);
COMMIT;
