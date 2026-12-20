
USE EChord;
GO

-- ============================================
-- EChord 热门歌曲排行榜存储过程
-- ============================================

CREATE OR ALTER PROCEDURE dbo.usp_get_top_songs
    @TopN INT = 10,
    @Days INT = 30
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. 参数合法性检查
    IF @TopN IS NULL OR @TopN < 1 OR @TopN > 100
       OR @Days IS NULL OR @Days < 1 OR @Days > 365
    BEGIN
        THROW 50002, N'排行参数不合法', 1;
    END;

    -- 2. 查询热门歌曲
    SELECT TOP (@TopN)
        s.song_id,
        s.title AS song_title,
        a.name AS artist_name,
        COUNT_BIG(ph.play_id) AS play_count,
        MAX(ph.played_at) AS last_played_at

    FROM dbo.songs AS s

    JOIN dbo.artists AS a
        ON s.artist_id = a.artist_id

    LEFT JOIN dbo.play_history AS ph
        ON s.song_id = ph.song_id
       AND ph.played_at >=
           DATEADD(DAY, -@Days, SYSUTCDATETIME())

    GROUP BY
        s.song_id,
        s.title,
        a.name

    ORDER BY
        play_count DESC,
        last_played_at DESC,
        s.song_id;
END;
GO

-- ============================================
-- 测试：查询最近30天播放次数最多的5首歌曲
-- ============================================

EXEC dbo.usp_get_top_songs
    @TopN = 5,
    @Days = 30;
GO
