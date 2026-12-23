package com.echord.repository;

import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

import com.echord.model.SongInfo;
import org.springframework.stereotype.*;
@Repository
public class SongRepository {
    private final JdbcTemplate db;
    public SongRepository(JdbcTemplate db){this.db=db;}

    public Map<String,Object> library(int userId, boolean admin,java.util.function.Predicate<String> available) {
        var data = new HashMap<String,Object>();
        var songs = db.queryForList("""
            SELECT s.song_id id,s.created_at imported,s.title,s.uploaded_by uploader,s.source,a.name artist,b.title album,s.duration_sec seconds,s.file_path,
              (SELECT STRING_AGG(g.name,N' / ') FROM song_genres sg JOIN genres g ON g.genre_id=sg.genre_id
               WHERE sg.song_id=s.song_id) genre,
              (SELECT COUNT(*) FROM play_history h WHERE h.song_id=s.song_id AND h.user_id=?) plays,
              (SELECT MAX(f.created_at) FROM favorites f WHERE f.song_id=s.song_id AND f.user_id=?) saved,
              (SELECT COUNT(*) FROM favorites f WHERE f.song_id=s.song_id AND f.user_id=?) liked
            FROM songs s JOIN artists a ON a.artist_id=s.artist_id LEFT JOIN albums b ON b.album_id=s.album_id
            ORDER BY s.song_id ASC
            """,userId,userId,userId);
        for(var row:songs){
            Object uploader=row.remove("uploader");
            row.put("editable",admin || Objects.equals(userId,uploader));
            row.put("ready",available.test((String)row.remove("file_path")));
        }
        data.put("songs",songs);
        data.put("lists",db.queryForList("SELECT playlist_id id,name FROM playlists WHERE user_id=? ORDER BY playlist_id",userId));
        data.put("items",db.queryForList("""
            SELECT p.playlist_id id,x.song_id song,x.added_at added FROM playlists p JOIN playlist_songs x
            ON x.playlist_id=p.playlist_id WHERE p.user_id=? ORDER BY x.position
            """,userId));
        data.put("history",db.queryForList("""
            SELECT song_id id,CONVERT(varchar(19),MAX(played_at),120) stamp
            FROM play_history WHERE user_id=? GROUP BY song_id ORDER BY MAX(played_at) DESC,MAX(play_id) DESC
            """,userId));
        data.put("genres",db.queryForList("SELECT genre_id id,name FROM genres ORDER BY name"));
        if (admin) data.put("stats",stats());
        if (admin) data.put("users",db.queryForList("SELECT user_id id,username,status FROM users WHERE role='USER'"));
        return data;
    }


    public Map<String,Object> stats() {
        return db.queryForMap("""
            SELECT (SELECT COUNT(*) FROM songs) AS songs,
                   (SELECT COUNT(*) FROM dbo.users) AS accounts,
                   (SELECT COUNT(*) FROM play_history) AS listens
            """);
    }

    public int changeGenre(String op, int id, String name) {
        return switch (op) {
            case "create" -> db.update("INSERT INTO genres(name) VALUES(?)", name);
            case "rename" -> db.update("UPDATE genres SET name=? WHERE genre_id=?", name,id);
            case "delete" -> db.update("""
                DELETE FROM genres WHERE genre_id=?
                AND NOT EXISTS (SELECT 1 FROM song_genres WHERE genre_id=?)
                """,id,id);
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        };
    }

    public String audio(int id){
        return db.queryForObject("SELECT file_path FROM songs WHERE song_id=?",String.class,id);
    }
    public List<Map<String,Object>> lyrics(int id){
        return db.queryForList("SELECT lrc_path,offset_ms FROM lyrics WHERE song_id=?",id);
    }
    public void checkOwner(int id,int user,boolean admin){
        var ids=db.queryForList("SELECT uploaded_by FROM songs WITH (UPDLOCK,HOLDLOCK) WHERE song_id=?",Integer.class,id);
        if(ids.isEmpty() || (!admin && ids.getFirst()!=user)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }
    public String title(int id){
        return db.queryForObject("SELECT title FROM songs WHERE song_id=?",String.class,id);
    }
    public void attach(int id,String path){
        db.update("INSERT INTO lyrics(song_id,lrc_path) VALUES(?,?)",id,path);
    }
    public void remove(int id){
        db.update("DELETE FROM play_history WHERE song_id=?",id);
        db.update("DELETE FROM songs WHERE song_id=?",id);
    }
    private int artist(SongInfo info){
        db.update("INSERT INTO artists(name) SELECT ? WHERE NOT EXISTS(SELECT 1 FROM artists WITH (UPDLOCK,HOLDLOCK) WHERE name=?)",info.artist(),info.artist());
        return db.queryForObject("SELECT artist_id FROM artists WHERE name=?",Integer.class,info.artist());
    }
    private Integer album(SongInfo info,int artist){
        if(info.album().isBlank()) return null;
        db.update("""
             INSERT INTO albums(title,artist_id) SELECT ?,? WHERE NOT EXISTS
             (SELECT 1 FROM albums WITH (UPDLOCK,HOLDLOCK) WHERE title=? AND artist_id=?)
             """,info.album(),artist,info.album(),artist);
        return db.queryForObject("SELECT album_id FROM albums WHERE title=? AND artist_id=?",Integer.class,info.album(),artist);
    }
    private void genres(int id,String names){
        for(String g:names.split("/")){
            String name=g.strip();
            if(name.isEmpty())continue;
            db.update("INSERT INTO genres(name) SELECT ? WHERE NOT EXISTS(SELECT 1 FROM genres WITH (UPDLOCK,HOLDLOCK) WHERE name=?)",name,name);
            db.update("""
                INSERT INTO song_genres(song_id,genre_id) SELECT ?,g.genre_id FROM genres g WHERE name=?
                AND NOT EXISTS(SELECT 1 FROM song_genres x WHERE x.song_id=? AND x.genre_id=g.genre_id)
                """,id,name,id);
        }
    }
    public void edit(int id,SongInfo info){
        int a=artist(info);
        db.update("UPDATE songs SET title=?,artist_id=?,album_id=? WHERE song_id=?",info.title(),a,album(info,a),id);
        db.update("DELETE FROM song_genres WHERE song_id=?",id);
        genres(id,info.genre());
    }
    public void insert(int user,SongInfo info,String path,String hash,String source,String lrc){
        int a=artist(info);
        db.update("""
            INSERT INTO songs(title,artist_id,album_id,duration_sec,file_path,file_hash,source,uploaded_by)
            VALUES(?,?,?,?,?,?,?,?)
            """,info.title(),a,album(info,a),info.seconds(),path,hash,source,user);
        int id=db.queryForObject("SELECT song_id FROM songs WHERE file_hash=?",Integer.class,hash);
        genres(id,info.genre());
        if(lrc!=null) db.update("INSERT INTO lyrics(song_id,lrc_path) VALUES (?,?)",id,lrc);
    }
}






