
USE EChord;
GO

IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.songs') AND name='IX_songs_title')
    CREATE INDEX IX_songs_title ON dbo.songs(title);
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.songs') AND name='IX_songs_artist')
    CREATE INDEX IX_songs_artist ON dbo.songs(artist_id);
GO

SELECT
    OBJECT_NAME(i.object_id) AS table_name,
    i.name AS index_name,
    i.is_unique,
    i.has_filter,
    i.filter_definition
FROM sys.indexes AS i
WHERE i.name IN (
    N'UX_users_email_not_null',
    N'IX_songs_title',
    N'IX_songs_artist',
    N'IX_play_history_song_time'
)
AND i.object_id IN (
    OBJECT_ID(N'dbo.users'),
    OBJECT_ID(N'dbo.songs'),
    OBJECT_ID(N'dbo.play_history')
)
ORDER BY table_name, index_name;
GO
