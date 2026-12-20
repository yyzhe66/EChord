package com.echord.repository;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class CollectionRepository {
    private final JdbcTemplate db;
    public CollectionRepository(JdbcTemplate db){this.db=db;}

    public boolean owns(int list,int userId){
        return !db.queryForList("SELECT playlist_id FROM playlists WITH (UPDLOCK,HOLDLOCK) WHERE playlist_id=? AND user_id=?",list,userId).isEmpty();
    }

    public void profile(String displayName,int userId){
        db.update("UPDATE dbo.users SET display_name=? WHERE user_id=?",displayName,userId);
    }

    public void like(int userId,int id){
        db.update("INSERT INTO favorites(user_id,song_id) VALUES (?,?)",userId,id);
    }

    public void unlike(int userId,int id){
        db.update("DELETE FROM favorites WHERE user_id=? AND song_id=?",userId,id);
    }

    public void create(int userId,String name){
        db.update("INSERT INTO playlists(user_id,name) VALUES (?,?)",userId,name);
    }

    public void rename(String name,int list){
        db.update("UPDATE playlists SET name=? WHERE playlist_id=?",name,list);
    }

    public void delete(int list){
        db.update("DELETE FROM playlist_songs WHERE playlist_id=?",list);
        db.update("DELETE FROM playlists WHERE playlist_id=?",list);
    }

    public void reorder(int list,String csv){
        if(!csv.matches("[0-9]+(,[0-9]+)*")) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
        var order=java.util.Arrays.stream(csv.split(",")).map(Integer::valueOf).toList();
        var dates=new java.util.HashMap<Integer,java.sql.Timestamp>();
        db.query("SELECT song_id,added_at FROM playlist_songs WITH (UPDLOCK,HOLDLOCK) WHERE playlist_id=?",
            (org.springframework.jdbc.core.RowCallbackHandler)rs->{dates.put(rs.getInt(1),rs.getTimestamp(2));},list);
        if(order.size()!=dates.size()||!dates.keySet().equals(new java.util.HashSet<>(order)))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT);
        db.update("DELETE FROM playlist_songs WHERE playlist_id=?",list);
        int position=0;
        for(int song:order)db.update("INSERT INTO playlist_songs(playlist_id,song_id,position,added_at) VALUES(?,?,?,?)",
            list,song,++position,dates.get(song));
    }

    public void add(int list,int id){
        db.update("""
                INSERT INTO playlist_songs(playlist_id,song_id,position)
                SELECT ?,?,COALESCE(MAX(position),0)+1 FROM playlist_songs WHERE playlist_id=?
                """,list,id,list);
    }

    public void remove(int list,int id){
        db.update("DELETE FROM playlist_songs WHERE playlist_id=? AND song_id=?",list,id);
    }

    public void status(int id){
        db.update("UPDATE dbo.users SET status=CASE WHEN status='ACTIVE' THEN 'DISABLED' ELSE 'ACTIVE' END WHERE role='USER' AND user_id=?",id);
    }
}


