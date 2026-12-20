
USE EChord;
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
