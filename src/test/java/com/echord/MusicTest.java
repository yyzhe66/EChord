package com.echord;

import com.echord.service.Lyrics;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:music;MODE=MSSQLServer","spring.datasource.driver-class-name=org.h2.Driver","spring.datasource.password=test","echord.musicbee=demo","server.servlet.session.persistent=false"})
@AutoConfigureMockMvc
class MusicTest {
    @Autowired MockMvc web;
    @Autowired com.echord.service.UserService users;
    @Autowired JdbcTemplate db;

    private void checkLogin() throws Exception {
        var session=new MockHttpSession();
        web.perform(get("/register").session(session)).andExpect(status().isOk());
        web.perform(post("/register").session(session).param("csrfToken",(String)session.getAttribute("csrfToken"))
            .param("username","testuser").param("password","DemoPass123").param("confirmPassword","DemoPass123"))
            .andExpect(redirectedUrl("/login"));
        assertTrue(db.queryForObject("SELECT password_hash FROM dbo.users WHERE username='testuser'",String.class).startsWith("$2"));
        web.perform(get("/login").session(session));
        var logged=web.perform(post("/login").session(session).param("csrfToken",(String)session.getAttribute("csrfToken"))
            .param("username","testuser").param("password","DemoPass123")).andExpect(redirectedUrl("/home"))
            .andReturn().getRequest().getSession(false);
        assertTrue(session.isInvalid());
        String home=web.perform(get("/home").session((MockHttpSession)logged))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        for(String id:new String[]{"profileBox","avatarFile","soundBox","soundButton","eqPreset","saveSearch","resumeEnabled"}){
            assertTrue(home.contains("id=\""+id+"\""),id);
        }
        assertTrue(home.indexOf("id=\"avatarFile\"")<home.indexOf("id=\"settings\""));
        web.perform(post("/api/music/action").session((MockHttpSession)logged)
            .header("X-CSRF",(String)logged.getAttribute("csrfToken"))
            .param("op","profile").param("name","Listener").param("id","0").param("list","0"))
            .andExpect(status().isOk());
        assertEquals("Listener",db.queryForObject("SELECT display_name FROM dbo.users WHERE username='testuser'",String.class));
        var account=(MockHttpSession)logged;
        String csrf=(String)logged.getAttribute("csrfToken");
        String password="/api/music/password";
        web.perform(post(password).session(account)).andExpect(status().isForbidden());
        web.perform(post(password).session(account).header("X-CSRF",csrf).param("current","wrong")
            .param("next","NewPass123").param("confirm","NewPass123")).andExpect(status().isBadRequest());
        var second=new MockHttpSession();
        web.perform(get("/login").session(second));
        var other=(MockHttpSession)web.perform(post("/login").session(second).param("csrfToken",(String)second.getAttribute("csrfToken"))
            .param("username","testuser").param("password","DemoPass123")).andReturn().getRequest().getSession(false);
        web.perform(post(password).session(account).header("X-CSRF",csrf).param("current","DemoPass123")
            .param("next","NewPass123").param("confirm","NewPass123")).andExpect(status().isNoContent());
        assertTrue(account.isInvalid());
        web.perform(get("/library").session(other)).andExpect(redirectedUrl("/login"));
        assertThrows(IllegalArgumentException.class,()->users.login("testuser","DemoPass123"));
        assertNotNull(users.login("testuser","NewPass123"));
        var logoutSession=new MockHttpSession();
        web.perform(get("/login").session(logoutSession));
        logged=web.perform(post("/login").session(logoutSession).param("csrfToken",(String)logoutSession.getAttribute("csrfToken"))
            .param("username","testuser").param("password","NewPass123")).andReturn().getRequest().getSession(false);
        web.perform(post("/logout").session((MockHttpSession)logged).param("csrfToken",(String)logged.getAttribute("csrfToken")))
            .andExpect(redirectedUrl("/login?loggedOut=true"));
    }

    private void checkAudio(MockHttpSession s) throws Exception {
        db.execute("CREATE TABLE artists(artist_id int identity,name varchar)");
        db.execute("CREATE TABLE songs(song_id int identity,title varchar,album_id int,artist_id int,duration_sec int,file_path varchar,file_hash varchar unique,source varchar,uploaded_by int)");
        db.execute("CREATE TABLE lyrics(song_id int,lrc_path varchar,offset_ms int default 0)");
        db.execute("CREATE TABLE play_history(user_id int,song_id int,session_id varchar unique,listened_sec int)");
        db.execute("CREATE TABLE albums(album_id int identity,title varchar,artist_id int)");
        db.execute("CREATE TABLE genres(genre_id int identity,name varchar)");
        db.execute("CREATE TABLE song_genres(song_id int,genre_id int)");
        byte[] wav=java.nio.file.Files.readAllBytes(java.nio.file.Path.of("demo/Dawn.wav"));
        for(String bad:new String[]{"../Dawn.wav","Dawn.exe","fake.mp3"}){
            web.perform(multipart("/api/music/metadata").file(new org.springframework.mock.web.MockMultipartFile(
                "audio",bad,"audio/wav",bad.equals("fake.mp3")?new byte[55]:wav)).session(s).header("X-CSRF","token"))
                .andExpect(status().isBadRequest());
        }
        web.perform(multipart("/api/music/metadata").file(new org.springframework.mock.web.MockMultipartFile(
            "audio","Dawn.wav","audio/wav",wav)).session(s).header("X-CSRF","token"))
            .andExpect(jsonPath("$.seconds").value(24)).andExpect(jsonPath("$.title").value("Dawn"));
        web.perform(multipart("/api/music/upload").file(new org.springframework.mock.web.MockMultipartFile("audio","Dawn.wav","audio/wav",wav)).session(s).header("X-CSRF","token")
            .param("title","晨光").param("artist","易弦").param("genre","").param("seconds","24"))
            .andExpect(status().isOk());
        web.perform(multipart("/api/music/lyrics").file(new org.springframework.mock.web.MockMultipartFile(
            "file","晨光.lrc","text/plain","[00:02.00]晨光".getBytes(java.nio.charset.StandardCharsets.UTF_8)))
            .session(s).header("X-CSRF","token").param("id","1")).andExpect(status().isOk());
        {
            web.perform(get("/api/music/audio/1").session(s).header("Range","bytes=0-3"))
                .andExpect(status().isPartialContent()).andExpect(content().string("RIFF"));
            web.perform(get("/api/music/lyrics/1").session(s)).andExpect(jsonPath("$[0].ms").value(2000));
            web.perform(multipart("/api/music/lyrics").file(new org.springframework.mock.web.MockMultipartFile(
                "file","晨光.lrc","text/plain","[00:03.00]corrected".getBytes())).session(s).header("X-CSRF","token").param("id","1"))
                .andExpect(status().isOk());
            web.perform(get("/api/music/lyrics/1").session(s)).andExpect(jsonPath("$[0].ms").value(3000));
            web.perform(multipart("/api/music/upload").file("audio",wav).file(new org.springframework.mock.web.MockMultipartFile(
                "lrc","other.lrc","text/plain","[00:01]wrong".getBytes())).session(s).header("X-CSRF","token")
                .param("title","晨光").param("artist","易弦").param("genre","")).andExpect(status().isBadRequest());
            checkRules(s);
        }
    }

    private void checkRules(MockHttpSession s)throws Exception{
        String session=java.util.UUID.randomUUID().toString();
        for(String ms:new String[]{"11999","12000","12000"}){
            web.perform(post("/api/music/listen").session(s).header("X-CSRF","token").param("id","1")
                .param("session",session).param("millis",ms)).andExpect(status().is(ms.equals("11999")?400:200));
        }
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM play_history",Integer.class));
        assertEquals(12,db.queryForObject("SELECT listened_sec FROM play_history",Integer.class));
        web.perform(get("/api/music/chart?days=0&top=10").session(s)).andExpect(status().isBadRequest());
        web.perform(post("/api/music/scan").session(s).header("X-CSRF","token")).andExpect(status().isForbidden());
        db.execute("UPDATE songs SET uploaded_by=2");
        web.perform(post("/api/music/erase").session(s).header("X-CSRF","token").param("id","1").param("confirmed","true"))
            .andExpect(status().isForbidden());
        db.execute("UPDATE songs SET uploaded_by=1");
        web.perform(post("/api/music/erase").session(s).header("X-CSRF","token").param("id","1").param("confirmed","false"))
            .andExpect(status().isBadRequest());
        web.perform(post("/api/music/edit").session(s).header("X-CSRF","token").param("id","1").param("title","新歌名")
            .param("artist","易弦").param("album","第一张").param("genre","器乐 / 古典")).andExpect(status().isOk());
        assertEquals(2,db.queryForObject("SELECT COUNT(*) FROM song_genres",Integer.class));
        assertEquals("新歌名",db.queryForObject("SELECT title FROM songs",String.class));
    }

    @Test void romaji(){
        assertEquals("夜\nyoru",Lyrics.parse("[00:01.23]夜\nyoru",0).getFirst().text());
    }
    @Test void times(){
        var l=Lyrics.parse("[offset:100]\n[00:03.5][00:01.02]弦\n[00:61]错误",10);
        assertEquals(2,l.size());
        assertEquals(930,l.getFirst().ms());
        assertEquals(3410,l.getLast().ms());
    }

    @Test void sessionAndPermissions() throws Exception {
        db.execute("CREATE SCHEMA IF NOT EXISTS dbo");
        db.execute("CREATE TABLE dbo.users(user_id int identity,username varchar,password_hash varchar,display_name varchar,email varchar,role varchar,status varchar,created_at timestamp)");
        db.execute("INSERT INTO dbo.users(username,password_hash,display_name,email,role,status,created_at) VALUES('abc','x','abc',null,'USER','ACTIVE',CURRENT_TIMESTAMP)");
        db.execute("CREATE TABLE favorites(user_id int,song_id int)");
        String url="/api/music/action";
        web.perform(get("/login")).andExpect(status().isOk());
        web.perform(get("/")).andExpect(redirectedUrl("/login"));
        var s=new MockHttpSession();

        s.setAttribute("credentialVersion",com.echord.service.UserService.credentialVersion(users.findById(1)));
        s.setAttribute("userId",1);
        s.setAttribute("csrfToken","token");
        web.perform(get("/").session(s)).andExpect(status().isOk());
        web.perform(post(url).session(s).param("op","like")).andExpect(status().isForbidden());
        web.perform(post(url).session(s).header("X-CSRF","token").param("op","status")).andExpect(status().isForbidden());
        for(String op:new String[]{"like","unlike"}){
            web.perform(post(url).session(s).header("X-CSRF","token").param("op",op).param("id","3")).andExpect(status().isOk());
            assertEquals(op.equals("like")?1:0,db.queryForObject("SELECT COUNT(*) FROM favorites",Integer.class));
        }
        db.execute("CREATE TABLE playlists(playlist_id int,user_id int)");
        db.execute("INSERT INTO playlists VALUES(5,2)");
        web.perform(post(url).session(s).header("X-CSRF","token").param("op","delete").param("list","5"))
            .andExpect(status().isForbidden());
        web.perform(get("/home")).andExpect(status().isOk());
        web.perform(get("/library").session(s)).andExpect(status().isOk());
        db.execute("CREATE TABLE playlist_songs(playlist_id int,song_id int,position int,added_at timestamp)");
        db.execute("INSERT INTO playlists VALUES(6,1)");
        db.execute("INSERT INTO playlist_songs VALUES(6,7,1,CURRENT_TIMESTAMP),(6,8,2,CURRENT_TIMESTAMP)");
        for(int list:new int[]{5,6})web.perform(post(url).session(s).header("X-CSRF","token").param("op","order").param("list",""+list).param("name","8,7"))
            .andExpect(status().is(list==5?403:200));
        assertEquals(8,db.queryForObject("SELECT song_id FROM playlist_songs WHERE position=1",Integer.class));
        checkLogin();
        var expired=new MockHttpSession(){
            @Override public long getCreationTime(){
                return System.currentTimeMillis()-java.time.Duration.ofDays(31).toMillis();
            }
        };
        expired.setAttribute("userId",1);
        web.perform(get("/library").session(expired)).andExpect(redirectedUrl("/login"));
        assertTrue(expired.isInvalid());
        checkAudio(s);
        web.perform(get("/api/music/audio/99999").session(s)).andExpect(status().isNotFound());
        web.perform(post("/api/music/listen").session(s).header("X-CSRF","token")
            .param("session",java.util.UUID.randomUUID().toString()).param("id","99999").param("millis","30000"))
            .andExpect(status().isNotFound());
        for (String path : new String[]{"/api/db-test","/api/songs"})
            web.perform(get(path).session(s)).andExpect(status().isNotFound());
        String genre="/api/music/genre";
        web.perform(post(genre).session(s).header("X-CSRF","token").param("id","0").param("op","create").param("name","Jazz"))
            .andExpect(status().isForbidden());
        db.execute("UPDATE dbo.users SET role='ADMIN' WHERE user_id=1");
        String used=db.queryForObject("SELECT MIN(genre_id) FROM song_genres",String.class);
        web.perform(post(genre).session(s).header("X-CSRF","token").param("id",used).param("op","delete"))
            .andExpect(status().isConflict());
        web.perform(post(genre).session(s).header("X-CSRF","token").param("id","0").param("op","create").param("name","Jazz"))
            .andExpect(status().isOk());
        String created=db.queryForObject("SELECT genre_id FROM genres WHERE name='Jazz'",String.class);
        for(String op : new String[]{"rename","delete"})
            web.perform(post(genre).session(s).header("X-CSRF","token").param("id",created).param("op",op).param("name","Jazz2"))
                .andExpect(status().isOk());
        db.execute("UPDATE dbo.users SET role='USER' WHERE user_id=1");
        var audioPath=java.nio.file.Path.of(db.queryForObject("SELECT file_path FROM songs",String.class));
        var lyricPath=java.nio.file.Path.of(db.queryForObject("SELECT lrc_path FROM lyrics",String.class));
        assertTrue(java.nio.file.Files.exists(audioPath)&&java.nio.file.Files.exists(lyricPath));
        web.perform(post("/api/music/erase").session(s).header("X-CSRF","token").param("id","1").param("confirmed","true"))
            .andExpect(status().isOk());
        assertFalse(java.nio.file.Files.exists(audioPath));
        assertFalse(java.nio.file.Files.exists(lyricPath));
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM play_history",Integer.class));
        db.execute("UPDATE dbo.users SET role='ADMIN' WHERE user_id=1");
        for(String expected:new String[]{"DISABLED","ACTIVE"}){
            web.perform(post(url).session(s).header("X-CSRF","token").param("op","status").param("id","2"))
                .andExpect(status().isOk());
            assertEquals(expected,db.queryForObject("SELECT status FROM dbo.users WHERE username='testuser'",String.class));
        }
        web.perform(post(url).session(s).header("X-CSRF","token").param("op","status").param("id","1"))
            .andExpect(status().isOk());
        assertEquals("ACTIVE",db.queryForObject("SELECT status FROM dbo.users WHERE user_id=1",String.class));
        for(String field:new String[]{"added","duplicates"}){
            web.perform(post("/api/music/scan").session(s).header("X-CSRF","token")).andExpect(jsonPath("$."+field).value(1));
        }
        assertEquals("IMPORT",db.queryForObject("SELECT source FROM songs",String.class));
        int imported=db.queryForObject("SELECT song_id FROM songs",Integer.class);
        web.perform(post("/api/music/erase").session(s).header("X-CSRF","token").param("id",String.valueOf(imported)).param("confirmed","true"))
            .andExpect(status().isOk());
        assertTrue(java.nio.file.Files.exists(java.nio.file.Path.of("demo/Dawn.wav")));
        assertTrue(java.nio.file.Files.exists(java.nio.file.Path.of("demo/Dawn.lrc")));
        db.execute("UPDATE dbo.users SET status='DISABLED'");
        web.perform(get("/").session(s)).andExpect(redirectedUrl("/login"));
    }
}











