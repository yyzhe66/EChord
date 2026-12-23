USE EChord;
GO

-- 可选：把常用流派写入数据库，供导入和编辑歌曲时选择。
-- 已存在的流派会跳过。重复执行会补回曾经删除的常用流派。
INSERT INTO dbo.genres(name)
SELECT v.name
FROM (VALUES
    (N'Pop'),
    (N'Rock'),
    (N'J-Pop'),
    (N'J-Rock'),
    (N'K-Pop'),
    (N'C-Pop'),
    (N'Anime'),
    (N'Soundtrack'),
    (N'Jazz'),
    (N'Blues'),
    (N'R&B'),
    (N'Soul'),
    (N'Funk'),
    (N'Hip-Hop'),
    (N'Rap'),
    (N'Electronic'),
    (N'House'),
    (N'Techno'),
    (N'Trance'),
    (N'EDM'),
    (N'Classical'),
    (N'Piano'),
    (N'Instrumental'),
    (N'Ambient'),
    (N'Indie'),
    (N'Metal'),
    (N'Country'),
    (N'Folk'),
    (N'Reggae'),
    (N'Latin'),
    (N'Lo-Fi'),
    (N'City Pop'),
    (N'流行'),
    (N'摇滚'),
    (N'民谣'),
    (N'古典'),
    (N'电子'),
    (N'动漫'),
    (N'原声'),
    (N'纯音乐'),
    (N'说唱'),
    (N'爵士'),
    (N'国风')
) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM dbo.genres AS g WHERE g.name = v.name);
GO
