package com.echord.service;

import com.echord.repository.CollectionRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.Set;

@Service
public class CollectionService {
    private final CollectionRepository repo;
    public CollectionService(CollectionRepository repo){this.repo=repo;}
    private static String clean(String value, int max) {
        if (value.isBlank() || value.length() > max)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return value.strip();
    }


    @Transactional
    public void action(int userId,boolean admin,HttpSession session,String op,int id,int list,String name){
        if (Set.of("order","add","remove","rename","delete").contains(op) &&
            !repo.owns(list,userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        switch(op) {
            case "profile" -> {
                repo.profile(clean(name,100),userId);
                session.setAttribute("displayName",name.strip());
            }
            case "like" -> repo.like(userId,id);
            case "unlike" -> repo.unlike(userId,id);
            case "create" -> repo.create(userId,clean(name,100));
            case "rename" -> repo.rename(clean(name,100),list);
            case "delete" -> {
                repo.delete(list);
            }
            case "order" -> repo.reorder(list,name);
            case "add" -> repo.add(list,id);
            case "remove" -> repo.remove(list,id);
            case "status" -> {
                if (!admin) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                repo.status(id);
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }

}




