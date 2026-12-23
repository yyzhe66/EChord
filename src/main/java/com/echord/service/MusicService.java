package com.echord.service;

import com.echord.service.Lyrics;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.*;
import java.io.IOException;
import java.util.*;

import com.echord.model.SongInfo;
import com.echord.repository.SongRepository;
import org.springframework.stereotype.*;
import org.springframework.transaction.support.*;
import static com.echord.service.MediaFiles.invalid;

@Service
public class MusicService {
    private final SongRepository songs;
    private final MediaFiles files;
    private final TransactionTemplate tx;

    public MusicService(SongRepository songs,MediaFiles files,TransactionTemplate tx){
        this.songs=songs; this.files=files; this.tx=tx;
    }

    public Map<String,Object> library(int user,boolean admin){
        var data=songs.library(user,admin,files::available);
        data.put("scanner",admin&&files.bee!=null);
        return data;
    }

    public void genre(boolean admin, String op, int id, String name) {
        if (!admin) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        name = name.strip();
        if (!op.equals("delete") && (name.isEmpty() || name.length()>50 || name.contains("/"))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (songs.changeGenre(op,id,name)==0) throw new ResponseStatusException(HttpStatus.CONFLICT);
    }

    public Path audio(int id){
        try{return files.resolve(songs.audio(id));}
        catch(IOException e){throw new ResponseStatusException(HttpStatus.NOT_FOUND);}
    }
    public List<Lyrics.Line> lyrics(int id)throws IOException{
        var rows=songs.lyrics(id);
        if(rows.isEmpty())return List.of();
        var row=rows.getFirst();
        return Lyrics.parse(Files.readString(files.resolve((String)row.get("lrc_path"))),(int)row.get("offset_ms"));
    }
    private SongInfo checked(SongInfo s,int seconds){
        if(s.title().isBlank()||s.artist().isBlank()||s.title().length()>200||s.artist().length()>200||
            s.album().length()>200||s.genre().length()>500||Arrays.stream(s.genre().split("/")).anyMatch(g->g.strip().length()>50))
            throw invalid();
        return new SongInfo(s.title().strip(),s.artist().strip(),s.album().strip(),s.genre().strip(),seconds);
    }
    @Transactional
    public void edit(int user,boolean admin,int id,SongInfo info){
        songs.checkOwner(id,user,admin);
        songs.edit(id,checked(info,0));
    }
    @Transactional
    public void erase(int user,boolean admin,int id){
        songs.checkOwner(id,user,admin);
        stageRemoval(songs.audio(id));
        for(var row:songs.lyrics(id))stageRemoval((String)row.get("lrc_path"));
        songs.remove(id);
    }

    // Defer physical deletion until the database has committed.
    private void stageRemoval(String name){
        Path path=Path.of(name).toAbsolutePath().normalize();
        if(!files.storage.equals(path.getParent()) || !Files.exists(path,LinkOption.NOFOLLOW_LINKS))return;
        if(!path.getFileName().toString().matches("(?i)[a-f0-9-]{36}[.](mp3|wav|lrc)") ||
            !Files.isRegularFile(path,LinkOption.NOFOLLOW_LINKS) || Files.isSymbolicLink(files.storage))throw invalid();
        Path pending=files.storage.resolve(UUID.randomUUID()+".pending");
        try{Files.move(path,pending);}catch(IOException ex){throw new ResponseStatusException(HttpStatus.CONFLICT);}
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            public void afterCompletion(int status){
                try{
                    if(status==STATUS_COMMITTED)Files.delete(pending);
                    else Files.move(pending,path);
                }catch(IOException ex){System.getLogger("EChord").log(System.Logger.Level.ERROR,"清理文件失败 "+pending,ex);}
            }
        });
    }

    @Transactional(rollbackFor=Exception.class)
    public void attach(int user,boolean admin,int id,MultipartFile file)throws IOException{
        songs.checkOwner(id,user,admin);
        String name=file.getOriginalFilename();
        if(name==null||!name.toLowerCase(Locale.ROOT).endsWith(".lrc")||file.getSize()>300000)throw invalid();
        String title=name.substring(0,name.length()-4).strip();
        if(!java.text.Normalizer.normalize(title,java.text.Normalizer.Form.NFKC).equalsIgnoreCase(
            java.text.Normalizer.normalize(songs.title(id).strip(),java.text.Normalizer.Form.NFKC)))throw invalid();
        String text=new String(file.getBytes(),java.nio.charset.StandardCharsets.UTF_8).replace("\uFEFF","");
        if(text.contains("\uFFFD")||Lyrics.parse(text,0).isEmpty())throw invalid();
        var old=songs.lyrics(id);
        Files.createDirectories(files.storage);
        String path=old.isEmpty()?"storage/"+UUID.randomUUID()+".lrc":(String)old.getFirst().get("lrc_path");
        if(old.isEmpty())songs.attach(id,path);
        else {
            if(!path.matches("(?i)storage/[a-f0-9-]{36}[.]lrc"))throw new ResponseStatusException(HttpStatus.CONFLICT);
            stageRemoval(path);
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            public void afterCompletion(int status){
                if(status==STATUS_ROLLED_BACK)try{Files.deleteIfExists(Path.of(path));}
                catch(IOException ex){System.getLogger("EChord").log(System.Logger.Level.ERROR,"歌词回滚失败",ex);}
            }
        });
        Files.writeString(Path.of(path),text,StandardOpenOption.CREATE_NEW);
    }
    public SongInfo preview(MultipartFile audio)throws IOException{
        String name=audio.getOriginalFilename();
        Path temp=Files.createTempFile("echord-",files.extension(name));
        try{
            audio.transferTo(temp);
            return files.inspect(temp,name);
        }finally{Files.deleteIfExists(temp);}
    }
    @Transactional(rollbackFor=Exception.class)
    public void upload(int user,MultipartFile audio,SongInfo info,MultipartFile lyrics)throws Exception{
        String lrc="";
        if(lyrics!=null){
            String expected=java.text.Normalizer.normalize(info.title().strip()+".lrc",java.text.Normalizer.Form.NFKC);
            if(lyrics.getSize()>300000||lyrics.getOriginalFilename()==null||
                !expected.equalsIgnoreCase(java.text.Normalizer.normalize(lyrics.getOriginalFilename(),java.text.Normalizer.Form.NFKC)))throw invalid();
            lrc=new String(lyrics.getBytes(),java.nio.charset.StandardCharsets.UTF_8).replace("\uFEFF","");
            if(lrc.isBlank()||lrc.contains("\uFFFD"))throw invalid();
        }
        if(lrc.length()>100000||(!lrc.isBlank()&&Lyrics.parse(lrc,0).isEmpty()))throw invalid();
        String original=audio.getOriginalFilename();
        String ext=files.extension(original);
        Files.createDirectories(files.storage);
        String base="storage/"+UUID.randomUUID();
        Path file=Path.of(base+ext), words=Path.of(base+".lrc");
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){
            public void afterCompletion(int status){
                if(status==STATUS_ROLLED_BACK)for(Path p:List.of(file,words)){
                    try{Files.deleteIfExists(p);}catch(IOException e){System.getLogger("EChord").log(System.Logger.Level.WARNING,"上传回滚失败",e);}
                }
            }
        });
        audio.transferTo(file.toAbsolutePath());
        SongInfo parsed=files.inspect(file,original);
        if(!lrc.isBlank())Files.writeString(words,lrc,StandardOpenOption.CREATE_NEW);
        songs.insert(user,checked(info,parsed.seconds()),base+ext,files.hash(file),"UPLOAD",lrc.isBlank()?null:base+".lrc");
    }
    public Map<String,Integer> scan(int user)throws IOException{
        if(files.bee==null||!Files.isDirectory(files.bee))throw invalid();
        Path root=files.bee.toRealPath();
        if(root.getParent()==null||root.startsWith(files.storage)||files.storage.startsWith(root))throw invalid();
        int added=0,duplicates=0,failed=0;
        try(var paths=Files.walk(root)){
            var iterator=paths.filter(p->Files.isRegularFile(p,LinkOption.NOFOLLOW_LINKS))
                .filter(p->p.toString().toLowerCase(Locale.ROOT).matches(".*[.](mp3|wav)")).iterator();
            while(iterator.hasNext()){
                try{
                    Path file=iterator.next().toRealPath();
                    if(!file.startsWith(root)||file.toString().length()>500)throw invalid();
                    SongInfo info=files.inspect(file,file.getFileName().toString());
                    String hash=files.hash(file);
                    Path lrc=file.resolveSibling(file.getFileName().toString().replaceFirst("[.][^.]+$",".lrc"));
                    String words=Files.isRegularFile(lrc,LinkOption.NOFOLLOW_LINKS)&&Files.size(lrc)<=100000?lrc.toString():null;
                    tx.executeWithoutResult(status->songs.insert(user,checked(info,info.seconds()),file.toString(),hash,"IMPORT",words));
                    added++;
                }catch(org.springframework.dao.DuplicateKeyException e){duplicates++;}
                catch(Exception e){failed++;}
            }
        }
        return Map.of("added",added,"duplicates",duplicates,"failed",failed);
    }
}






