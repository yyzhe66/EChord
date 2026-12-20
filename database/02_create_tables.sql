
USE EChord;
GO

-- 1. 用户表
IF OBJECT_ID(N'dbo.users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.users (
        user_id INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_users PRIMARY KEY,
        username NVARCHAR(50) NOT NULL
            CONSTRAINT UQ_users_username UNIQUE,
        password_hash VARCHAR(100) NOT NULL,
        display_name NVARCHAR(100) NOT NULL,
        email NVARCHAR(254) NULL,
        role VARCHAR(10) NOT NULL
            CONSTRAINT DF_users_role DEFAULT 'USER',
        status VARCHAR(10) NOT NULL
            CONSTRAINT DF_users_status DEFAULT 'ACTIVE',
        created_at DATETIME2(0) NOT NULL
            CONSTRAINT DF_users_created DEFAULT SYSUTCDATETIME(),

        CONSTRAINT CK_users_role
            CHECK (role IN ('USER', 'ADMIN')),
        CONSTRAINT CK_users_status
            CHECK (status IN ('ACTIVE', 'DISABLED'))
    );
END;
GO

-- 2. 歌手表
IF OBJECT_ID(N'dbo.artists', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.artists (
        artist_id INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_artists PRIMARY KEY,
        name NVARCHAR(200) NOT NULL
            CONSTRAINT UQ_artists_name UNIQUE
    );
END;
GO

-- 3. 音乐类型表
IF OBJECT_ID(N'dbo.genres', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.genres (
        genre_id INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_genres PRIMARY KEY,
        name NVARCHAR(50) NOT NULL
            CONSTRAINT UQ_genres_name UNIQUE
    );
END;
GO

-- 4. 专辑表
IF OBJECT_ID(N'dbo.albums', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.albums (
        album_id INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_albums PRIMARY KEY,
        title NVARCHAR(200) NOT NULL,
        artist_id INT NOT NULL,
        release_year SMALLINT NULL,

        CONSTRAINT UQ_albums_title_artist
            UNIQUE (title, artist_id),
        CONSTRAINT CK_albums_release_year
            CHECK (release_year BETWEEN 1900 AND 2100)
    );
END;
GO

-- 5. 歌曲表
IF OBJECT_ID(N'dbo.songs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.songs (
        song_id INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_songs PRIMARY KEY,
        title NVARCHAR(200) NOT NULL,
        artist_id INT NOT NULL,
        album_id INT NULL,
        duration_sec INT NOT NULL,
        file_path NVARCHAR(500) NOT NULL
            CONSTRAINT UQ_songs_file_path UNIQUE,
        file_hash CHAR(64) NOT NULL
            CONSTRAINT UQ_songs_file_hash UNIQUE,
        source VARCHAR(10) NOT NULL,
        uploaded_by INT NOT NULL,
        created_at DATETIME2(0) NOT NULL
            CONSTRAINT DF_songs_created DEFAULT SYSUTCDATETIME(),

        CONSTRAINT CK_songs_duration
            CHECK (duration_sec > 0),
        CONSTRAINT CK_songs_source
            CHECK (source IN ('UPLOAD', 'IMPORT'))
    );
END;
GO

-- 6. 歌词表
IF OBJECT_ID(N'dbo.lyrics', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.lyrics (
        song_id INT NOT NULL
            CONSTRAINT PK_lyrics PRIMARY KEY,
        lrc_path NVARCHAR(500) NOT NULL,
        offset_ms INT NOT NULL
            CONSTRAINT DF_lyrics_offset DEFAULT 0
    );
END;
GO

-- 7. 歌单表
IF OBJECT_ID(N'dbo.playlists', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.playlists (
        playlist_id INT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_playlists PRIMARY KEY,
        user_id INT NOT NULL,
        name NVARCHAR(100) NOT NULL,
        description NVARCHAR(1000) NULL,
        created_at DATETIME2(0) NOT NULL
            CONSTRAINT DF_playlists_created DEFAULT SYSUTCDATETIME(),

        CONSTRAINT UQ_playlists_user_name
            UNIQUE (user_id, name)
    );
END;
GO

-- 8. 歌曲类型关联表
IF OBJECT_ID(N'dbo.song_genres', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.song_genres (
        song_id INT NOT NULL,
        genre_id INT NOT NULL,

        CONSTRAINT PK_song_genres
            PRIMARY KEY (song_id, genre_id)
    );
END;
GO

-- 9. 歌单歌曲关联表
IF OBJECT_ID(N'dbo.playlist_songs', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.playlist_songs (
        playlist_id INT NOT NULL,
        song_id INT NOT NULL,
        position INT NOT NULL,
        added_at DATETIME2(0) NOT NULL
            CONSTRAINT DF_playlist_songs_added
            DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_playlist_songs
            PRIMARY KEY (playlist_id, song_id),
        CONSTRAINT UQ_playlist_songs_position
            UNIQUE (playlist_id, position),
        CONSTRAINT CK_playlist_songs_position
            CHECK (position > 0)
    );
END;
GO

-- 10. 收藏表
IF OBJECT_ID(N'dbo.favorites', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.favorites (
        user_id INT NOT NULL,
        song_id INT NOT NULL,
        created_at DATETIME2(0) NOT NULL
            CONSTRAINT DF_favorites_created DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_favorites
            PRIMARY KEY (user_id, song_id)
    );
END;
GO

-- 11. 播放记录表
IF OBJECT_ID(N'dbo.play_history', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.play_history (
        play_id BIGINT IDENTITY(1,1) NOT NULL
            CONSTRAINT PK_play_history PRIMARY KEY,
        user_id INT NOT NULL,
        song_id INT NOT NULL,
        session_id UNIQUEIDENTIFIER NOT NULL
            CONSTRAINT UQ_play_history_session UNIQUE,
        played_at DATETIME2(0) NOT NULL
            CONSTRAINT DF_play_history_played DEFAULT SYSUTCDATETIME(),
        listened_sec INT NOT NULL,

        CONSTRAINT CK_play_history_listened
            CHECK (listened_sec >= 0)
    );
END;
GO
