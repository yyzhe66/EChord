package com.echord.service;

import org.springframework.http.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.*;
import java.io.IOException;
import java.security.MessageDigest;
import java.util.*;

import com.echord.model.SongInfo;
import org.springframework.stereotype.*;
import org.jaudiotagger.audio.AudioFileIO;
import org.jaudiotagger.tag.*;
import org.springframework.beans.factory.annotation.Value;

@Component
public class MediaFiles {
    final Path storage=Path.of("storage").toAbsolutePath().normalize();
    final Path bee;
    public MediaFiles(@Value("${echord.musicbee:}") String directory){
        bee=directory.isBlank()?null:Path.of(directory).toAbsolutePath().normalize();
    }
    static ResponseStatusException invalid(){return new ResponseStatusException(HttpStatus.BAD_REQUEST);}

    Path resolve(String path) throws IOException {
        Path file=Path.of(path).toRealPath();
        if(Files.isRegularFile(file) && ((Files.isDirectory(storage)&&file.startsWith(storage.toRealPath()))
            || (bee!=null&&Files.isDirectory(bee)&&file.startsWith(bee.toRealPath())))) return file;
        throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
    boolean available(String path){
        try {resolve(path);return true;}catch(Exception e){return false;}
    }
    String extension(String name){
        if(name==null||name.isBlank()||name.contains("/")||name.contains("\\")||name.contains(".."))throw invalid();
        String ext=name.substring(Math.max(0,name.lastIndexOf('.'))).toLowerCase(Locale.ROOT);
        if(!Set.of(".mp3",".wav").contains(ext))throw invalid();
        return ext;
    }
    String hash(Path file) throws Exception {
        var digest=MessageDigest.getInstance("SHA-256");
        try(var stream=new java.security.DigestInputStream(Files.newInputStream(file),digest)){
            stream.transferTo(java.io.OutputStream.nullOutputStream());
        }
        return HexFormat.of().formatHex(digest.digest());
    }
    private String tag(Tag tag,FieldKey key,String fallback){
        String value=tag==null?"":tag.getFirst(key);
        return value==null||value.isBlank()?fallback:value.strip();
    }
    SongInfo inspect(Path file,String original){
        try{
            String ext=extension(original);
            if(ext.equals(".wav")){
                try(var stream=Files.newInputStream(file)){
                    byte[] header=stream.readNBytes(12);
                    if(header.length!=12 || !new String(header,0,4).equals("RIFF") ||
                        !new String(header,8,4).equals("WAVE"))throw invalid();
                }
            }
            var parsed=AudioFileIO.read(file.toFile());
            Tag t=parsed.getTag();
            int seconds=(int)Math.ceil(parsed.getAudioHeader().getPreciseTrackLength());
            if(seconds<1)throw invalid();
            return new SongInfo(tag(t,FieldKey.TITLE,original.substring(0,original.length()-ext.length())),
                tag(t,FieldKey.ARTIST,"未知歌手"),tag(t,FieldKey.ALBUM,""),tag(t,FieldKey.GENRE,""),seconds);
        } catch(Exception e){throw invalid();}
    }
}


