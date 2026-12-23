USE EChord;
SET XACT_ABORT ON;
BEGIN TRAN;
GRANT UPDATE ON dbo.users (display_name,status) TO echord_app;
GRANT SELECT,INSERT ON dbo.artists TO echord_app;
GRANT SELECT ON dbo.albums TO echord_app;
GRANT SELECT,INSERT ON dbo.genres TO echord_app;
GRANT SELECT,INSERT ON dbo.song_genres TO echord_app;
GRANT INSERT ON dbo.songs TO echord_app;
GRANT UPDATE ON dbo.songs (title) TO echord_app;
GRANT SELECT,INSERT ON dbo.lyrics TO echord_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.playlists TO echord_app;
GRANT SELECT,INSERT,DELETE ON dbo.playlist_songs TO echord_app;
GRANT SELECT,INSERT,DELETE ON dbo.favorites TO echord_app;
GRANT SELECT,INSERT ON dbo.play_history TO echord_app;
COMMIT;

GRANT UPDATE ON dbo.users (password_hash) TO echord_app;

GRANT UPDATE ON dbo.genres(name) TO echord_app;
GRANT DELETE ON dbo.genres TO echord_app;
