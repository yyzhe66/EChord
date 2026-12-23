package com.echord.controller;

import com.echord.service.Lyrics;
import org.springframework.dao.EmptyResultDataAccessException;
import jakarta.servlet.http.HttpSession;
import org.springframework.core.io.FileSystemResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.*;
import java.io.IOException;
import java.util.*;

import com.echord.model.SongInfo;
import com.echord.service.*;
@RestController
@RequestMapping("/api/music")
public class MusicController {
    private final MusicService music;
    private final PlaybackService playback;
    private final CollectionService collections;
    public MusicController(MusicService music, PlaybackService playback,CollectionService collections){
        this.music=music;
        this.playback=playback;
        this.collections=collections;
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<String> conflict() {
        return ResponseEntity.status(409).body("记录重复或数据不符合约束");
    }

    @GetMapping
    public Map<String,Object> library(@SessionAttribute int userId, @RequestAttribute boolean admin) {
        return music.library(userId,admin);
    }

    @ExceptionHandler(EmptyResultDataAccessException.class)
    ResponseEntity<Void> missingSong() {
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/genre")
    public void genre(@RequestAttribute boolean admin, @RequestParam String op,
                      @RequestParam int id, @RequestParam(defaultValue="") String name) {
        music.genre(admin,op,id,name);
    }

    @GetMapping("/audio/{id}")
    public ResponseEntity<FileSystemResource> audio(@PathVariable int id) {
        Path file=music.audio(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.toString().toLowerCase(Locale.ROOT).endsWith(".wav")?"audio/wav":"audio/mpeg"))
                .body(new FileSystemResource(file));
    }

    @GetMapping("/cover/{id}")
    public ResponseEntity<byte[]> cover(@PathVariable int id){
        try{
            var tag=org.jaudiotagger.audio.AudioFileIO.read(music.audio(id).toFile()).getTag();
            var art=tag.getFirstArtwork();
            if(art!=null&&!art.isLinked()){
                byte[] bytes=art.getBinaryData();
                if(bytes!=null&&bytes.length>4&&bytes.length<8000000){
                    boolean jpg=bytes[0]==-1&&bytes[1]==-40;
                    if(jpg||(bytes[0]==-119&&bytes[1]==80))
                        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(java.time.Duration.ofHours(1)).cachePrivate())
                            .contentType(jpg?MediaType.IMAGE_JPEG:MediaType.IMAGE_PNG).body(bytes);
                }
            }
        }catch(Exception ignored){ /* use the brand cover */ }
        return ResponseEntity.status(302).location(java.net.URI.create("/images/Echord_logo_borderless.png")).build();
    }

    @GetMapping("/lyrics/{id}")
    public List<Lyrics.Line> lyrics(@PathVariable int id) throws IOException {
        return music.lyrics(id);
    }

    @PostMapping("/action")
    public void action(@SessionAttribute int userId,@RequestAttribute boolean admin,HttpSession session,
                       @RequestParam String op,@RequestParam(defaultValue="0") int id,
                       @RequestParam(defaultValue="0") int list,@RequestParam(defaultValue="") String name) {
        collections.action(userId,admin,session,op,id,list,name);
    }
    @GetMapping("/chart")
    public List<Map<String,Object>> chart(@RequestParam int days,@RequestParam int top){
        return playback.chart(days,top);
    }
    @PostMapping("/listen")
    public void listen(@SessionAttribute int userId,@RequestParam int id,@RequestParam UUID session,@RequestParam long millis){
        playback.listen(userId,id,session,millis);
    }
    @PostMapping("/metadata")
    public SongInfo metadata(@RequestParam MultipartFile audio) throws IOException {
        return music.preview(audio);
    }
    @PostMapping("/upload")
    public void upload(@SessionAttribute int userId,@RequestParam MultipartFile audio,
            @RequestParam String title,@RequestParam String artist,@RequestParam String genre,
            @RequestParam(defaultValue="") String album,@RequestParam(required=false) MultipartFile lrc) throws Exception {
        music.upload(userId,audio,new SongInfo(title,artist,album,genre,0),lrc);
    }
    @PostMapping("/edit")
    public void edit(@SessionAttribute int userId,@RequestAttribute boolean admin,@RequestParam int id,
            @RequestParam String title,@RequestParam String artist,@RequestParam String album,@RequestParam String genre){
        music.edit(userId,admin,id,new SongInfo(title,artist,album,genre,0));
    }
    @PostMapping("/lyrics")
    public void attach(@SessionAttribute int userId,@RequestAttribute boolean admin,@RequestParam int id,
                       @RequestParam MultipartFile file)throws IOException{
        music.attach(userId,admin,id,file);
    }
    @PostMapping("/erase")
    public void erase(@SessionAttribute int userId,@RequestAttribute boolean admin,@RequestParam int id,@RequestParam boolean confirmed){
        if(!confirmed) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        music.erase(userId,admin,id);
    }
    @PostMapping("/scan")
    public Map<String,Integer> scan(@SessionAttribute int userId,@RequestAttribute boolean admin) throws IOException {
        if(!admin) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        return music.scan(userId);
    }
}










