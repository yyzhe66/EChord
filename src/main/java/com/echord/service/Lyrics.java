package com.echord.service;

import java.util.*;
import java.util.regex.Pattern;

public class Lyrics {
    public record Line(long ms, String text) {}
    private static final Pattern TIME = Pattern.compile("\\[(\\d{1,3}):([0-5]\\d)(?:[.:](\\d{1,3}))?]");
    public static List<Line> parse(String raw, int offset) {
        List<Line> lines = new ArrayList<>();
        var shift = Pattern.compile("\\[offset:([+-]?\\d{1,7})]", Pattern.CASE_INSENSITIVE).matcher(raw);
        long delta = offset - (shift.find() ? Long.parseLong(shift.group(1)) : 0);
        int start=0;
        for (String row : raw.split("\\R")) {
            var match = TIME.matcher(row);
            String text = match.replaceAll("").strip();
            if (!match.find(0)) {
                if(!text.isBlank()&&!text.startsWith("["))
                    for (int i = start; i < lines.size(); i++) {
                        Line old=lines.get(i);
                        lines.set(i,new Line(old.ms(),old.text()+"\n"+text));
                    }
                continue;
            }
            start=lines.size();
            match.reset();
            while (match.find()) {
                String fraction = Objects.toString(match.group(3), "") + "000";
                long ms = (Long.parseLong(match.group(1))*60 + Long.parseLong(match.group(2)))*1000
                        + Integer.parseInt(fraction.substring(0,3));
                lines.add(new Line(ms + delta, text));
            }
        }
        lines.sort(Comparator.comparingLong(Line::ms));
        List<Line> grouped=new ArrayList<>();
        for(Line line:lines){
            if(!grouped.isEmpty()&&grouped.getLast().ms()==line.ms()){
                Line previous=grouped.removeLast();
                grouped.add(new Line(line.ms(),(previous.text()+"\n"+line.text()).strip()));
            }else grouped.add(line);
        }
        return grouped;
    }
}


