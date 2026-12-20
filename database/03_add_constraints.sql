
USE EChord;
GO

-- 1. albums -> artists
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_albums_artists'
)
ALTER TABLE dbo.albums ADD CONSTRAINT FK_albums_artists
FOREIGN KEY (artist_id) REFERENCES dbo.artists(artist_id);

-- 2. songs -> artists
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_songs_artists'
)
ALTER TABLE dbo.songs ADD CONSTRAINT FK_songs_artists
FOREIGN KEY (artist_id) REFERENCES dbo.artists(artist_id);

-- 3. songs -> albums
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_songs_albums'
)
ALTER TABLE dbo.songs ADD CONSTRAINT FK_songs_albums
FOREIGN KEY (album_id) REFERENCES dbo.albums(album_id);

-- 4. songs -> users
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_songs_users'
)
ALTER TABLE dbo.songs ADD CONSTRAINT FK_songs_users
FOREIGN KEY (uploaded_by) REFERENCES dbo.users(user_id);

-- 5. lyrics -> songs
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_lyrics_songs'
)
ALTER TABLE dbo.lyrics ADD CONSTRAINT FK_lyrics_songs
FOREIGN KEY (song_id) REFERENCES dbo.songs(song_id)
ON DELETE CASCADE;

-- 6. playlists -> users
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_playlists_users'
)
ALTER TABLE dbo.playlists ADD CONSTRAINT FK_playlists_users
FOREIGN KEY (user_id) REFERENCES dbo.users(user_id);

-- 7. song_genres -> songs
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_song_genres_songs'
)
ALTER TABLE dbo.song_genres ADD CONSTRAINT FK_song_genres_songs
FOREIGN KEY (song_id) REFERENCES dbo.songs(song_id)
ON DELETE CASCADE;

-- 8. song_genres -> genres
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_song_genres_genres'
)
ALTER TABLE dbo.song_genres ADD CONSTRAINT FK_song_genres_genres
FOREIGN KEY (genre_id) REFERENCES dbo.genres(genre_id);

-- 9. playlist_songs -> playlists
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_playlist_songs_playlists'
)
ALTER TABLE dbo.playlist_songs
ADD CONSTRAINT FK_playlist_songs_playlists
FOREIGN KEY (playlist_id) REFERENCES dbo.playlists(playlist_id)
ON DELETE CASCADE;

-- 10. playlist_songs -> songs
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_playlist_songs_songs'
)
ALTER TABLE dbo.playlist_songs
ADD CONSTRAINT FK_playlist_songs_songs
FOREIGN KEY (song_id) REFERENCES dbo.songs(song_id)
ON DELETE CASCADE;

-- 11. favorites -> users
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_favorites_users'
)
ALTER TABLE dbo.favorites ADD CONSTRAINT FK_favorites_users
FOREIGN KEY (user_id) REFERENCES dbo.users(user_id);

-- 12. favorites -> songs
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_favorites_songs'
)
ALTER TABLE dbo.favorites ADD CONSTRAINT FK_favorites_songs
FOREIGN KEY (song_id) REFERENCES dbo.songs(song_id)
ON DELETE CASCADE;

-- 13. play_history -> users
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_play_history_users'
)
ALTER TABLE dbo.play_history
ADD CONSTRAINT FK_play_history_users
FOREIGN KEY (user_id) REFERENCES dbo.users(user_id);

-- 14. play_history -> songs
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_play_history_songs'
)
ALTER TABLE dbo.play_history
ADD CONSTRAINT FK_play_history_songs
FOREIGN KEY (song_id) REFERENCES dbo.songs(song_id);
GO
