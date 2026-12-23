package com.echord.service;

import com.echord.repository.PlaybackRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;

@Service
public class PlaybackService {
    private final PlaybackRepository repo;
    public PlaybackService(PlaybackRepository repo){this.repo=repo;}

    @Transactional
    public void listen(int user,int song,UUID session,long millis){
        int duration=repo.duration(song);
        long threshold = Math.min(30_000L, duration * 500L);
        if (millis < threshold || millis > duration * 1000L)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        repo.record(user,song,session,(int)(millis/1000));
    }

    public List<Map<String,Object>> chart(int days,int top){
        if (days < 1 || days > 365 || top < 1 || top > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return repo.chart(days,top);
    }
}
