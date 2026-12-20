package com.echord.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.util.*;

@Repository
public class PlaybackRepository {
    private final JdbcTemplate db;
    public PlaybackRepository(JdbcTemplate db){ this.db=db; }

    public int duration(int song) {
        return db.queryForObject("SELECT duration_sec FROM songs WHERE song_id=?", Integer.class,song);
    }

    public void record(int user,int song,UUID session,int seconds){
        db.update("""
            INSERT INTO play_history(user_id,song_id,session_id,listened_sec)
            SELECT ?,?,?,? WHERE NOT EXISTS
            (SELECT 1 FROM play_history WITH (UPDLOCK,HOLDLOCK) WHERE session_id=?)
            """,user,song,session.toString(),seconds,session.toString());
    }

    public List<Map<String,Object>> chart(int days,int top){
        return db.queryForList("EXEC dbo.usp_get_top_songs @TopN=?, @Days=?",top,days);
    }
}
