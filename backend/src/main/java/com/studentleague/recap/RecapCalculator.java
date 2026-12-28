package com.studentleague.recap;

import com.studentleague.matches.clock.MatchClock;
import com.studentleague.matches.domain.ForfeitRules;
import com.studentleague.matches.domain.MatchEventType;
import com.studentleague.matches.entity.Match;
import com.studentleague.matches.entity.MatchEvent;
import com.studentleague.matches.entity.MatchLineupPlayer;
import com.studentleague.matches.scoring.OwnGoals;
import com.studentleague.players.entity.PlayerProfile;
import com.studentleague.recap.dto.RecapResponse;
import com.studentleague.recap.dto.RecapResponse.RecapAssister;
import com.studentleague.recap.dto.RecapResponse.RecapAttack;
import com.studentleague.recap.dto.RecapResponse.RecapBiggestWin;
import com.studentleague.recap.dto.RecapResponse.RecapCleanSheets;
import com.studentleague.recap.dto.RecapResponse.RecapCleanestTeam;
import com.studentleague.recap.dto.RecapResponse.RecapComeback;
import com.studentleague.recap.dto.RecapResponse.RecapCommonScore;
import com.studentleague.recap.dto.RecapResponse.RecapContributions;
import com.studentleague.recap.dto.RecapResponse.RecapDiscipline;
import com.studentleague.recap.dto.RecapResponse.RecapDuo;
import com.studentleague.recap.dto.RecapResponse.RecapFairPlayTeam;
import com.studentleague.recap.dto.RecapResponse.RecapFunStats;
import com.studentleague.recap.dto.RecapResponse.RecapGoalRecords;
import com.studentleague.recap.dto.RecapResponse.RecapGoalkeepers;
import com.studentleague.recap.dto.RecapResponse.RecapGoalsByTime;
import com.studentleague.recap.dto.RecapResponse.RecapGoalsPerMatch;
import com.studentleague.recap.dto.RecapResponse.RecapHatTrickLeader;
import com.studentleague.recap.dto.RecapResponse.RecapHatTricks;
import com.studentleague.recap.dto.RecapResponse.RecapHottestDay;
import com.studentleague.recap.dto.RecapResponse.RecapHottestMatch;
import com.studentleague.recap.dto.RecapResponse.RecapIronMan;
import com.studentleague.recap.dto.RecapResponse.RecapMatchHaul;
import com.studentleague.recap.dto.RecapResponse.RecapMatchRecords;
import com.studentleague.recap.dto.RecapResponse.RecapMatchScore;
import com.studentleague.recap.dto.RecapResponse.RecapPersonal;
import com.studentleague.recap.dto.RecapResponse.RecapScorer;
import com.studentleague.recap.dto.RecapResponse.RecapSummary;
import com.studentleague.recap.dto.RecapResponse.RecapTeamAttack;
import com.studentleague.recap.dto.RecapResponse.RecapTeamDefense;
import com.studentleague.recap.dto.RecapResponse.RecapTeamRecords;
import com.studentleague.recap.dto.RecapResponse.RecapTimeBucket;
import com.studentleague.recap.dto.RecapResponse.RecapTimedGoal;
import com.studentleague.recap.dto.RecapResponse.RecapWinStreak;
import com.studentleague.teams.entity.Team;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

final class RecapCalculator {

    static final ZoneId MOSCOW = ZoneId.of("Europe/Moscow");
    static final int YEAR = 2026;
    private static final int[] BUCKET_FROM = {0, 5, 10, 15, 20, 25, 30, 35, 40};
    private static final String[] BUCKET_LABEL = {
            "0–5'", "5–10'", "10–15'", "15–20'", "20–25'", "25–30'", "30–35'", "35–40'", "40'+"
    };

    private RecapCalculator() {
    }

    static RecapResponse build(
            List<Match> matches,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, List<MatchLineupPlayer>> lineupsByMatch,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        List<Match> played = matches == null ? List.of() : matches;
        Map<UUID, List<MatchEvent>> events = eventsByMatch == null ? Map.of() : eventsByMatch;
        Map<UUID, List<MatchLineupPlayer>> lineups = lineupsByMatch == null ? Map.of() : lineupsByMatch;
        Map<UUID, PlayerProfile> people = profiles == null ? Map.of() : profiles;
        Map<UUID, Team> clubs = teams == null ? Map.of() : teams;
        Map<UUID, String> photos = avatars == null ? Map.of() : avatars;

        List<Match> open = played.stream().filter(match -> !ForfeitRules.active(match)).toList();
        PlayerBook book = tallyPlayers(open, events, lineups);
        RecapSummary summary = summary(played, open, book);
        RecapAttack attack = attack(book, people, clubs, photos);
        RecapGoalRecords goalRecords = goalRecords(open, events, people, clubs, photos);
        RecapGoalsByTime goalsByTime = goalsByTime(open, events);
        RecapTeamRecords teamRecords = teamRecords(open, clubs);
        RecapMatchRecords matchRecords = matchRecords(open, events, clubs);
        RecapGoalkeepers keepers = goalkeepers(open, events, lineups, people, clubs, photos);
        RecapDiscipline discipline = discipline(played, events, clubs);
        RecapFunStats funStats = funStats(open, events, book, people, clubs, photos);
        return new RecapResponse(
                YEAR,
                emptySummary(summary) ? null : summary,
                emptyAttack(attack) ? null : attack,
                emptyGoals(goalRecords) ? null : goalRecords,
                goalsByTime,
                emptyTeams(teamRecords) ? null : teamRecords,
                emptyMatches(matchRecords) ? null : matchRecords,
                emptyKeepers(keepers) ? null : keepers,
                emptyDiscipline(discipline) ? null : discipline,
                emptyFun(funStats) ? null : funStats,
                null
        );
    }

    static RecapPersonal personal(
            UUID playerId,
            List<Match> matches,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, List<MatchLineupPlayer>> lineupsByMatch,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        if (playerId == null) {
            return null;
        }
        List<Match> open = (matches == null ? List.<Match>of() : matches).stream()
                .filter(match -> !ForfeitRules.active(match))
                .toList();
        PlayerBook book = tallyPlayers(open, eventsByMatch == null ? Map.of() : eventsByMatch, lineupsByMatch == null ? Map.of() : lineupsByMatch);
        PlayerTally tally = book.players.get(playerId);
        if (tally == null || tally.appearances < 1) {
            return null;
        }
        RecapMatchHaul best = bestMatchFor(
                playerId,
                open,
                eventsByMatch == null ? Map.of() : eventsByMatch,
                profiles,
                teams,
                avatars == null ? Map.of() : avatars
        );
        return new RecapPersonal(
                playerId,
                playerName(profiles.get(playerId)),
                teamName(teams, tally.teamId),
                positive(tally.appearances),
                positive(tally.goals),
                positive(tally.assists),
                best
        );
    }

    static boolean inYear(Match match) {
        Instant when = matchTime(match);
        if (when == null) {
            return false;
        }
        return when.atZone(MOSCOW).getYear() == YEAR;
    }

    static Instant matchTime(Match match) {
        if (match.getFinishedAt() != null) {
            return match.getFinishedAt();
        }
        if (match.getStartedAt() != null) {
            return match.getStartedAt();
        }
        return match.getScheduledAt();
    }

    static boolean timed(MatchEvent event) {
        return event != null
                && !event.isVoided()
                && event.getGameTime() != null
                && event.getGameTime() > 0;
    }

    private static RecapSummary summary(List<Match> played, List<Match> open, PlayerBook book) {
        int goals = 0;
        for (Match match : open) {
            goals += match.getHomeScore() + match.getAwayScore();
        }
        Double perMatch = null;
        if (!open.isEmpty() && goals > 0) {
            perMatch = Math.round((goals * 10.0) / open.size()) / 10.0;
            if (perMatch == 0.0) {
                perMatch = null;
            }
        }
        Set<UUID> teams = new HashSet<>();
        Set<UUID> tournaments = new HashSet<>();
        for (Match match : played) {
            teams.add(match.getHomeTeamId());
            teams.add(match.getAwayTeamId());
            tournaments.add(match.getTournamentId());
        }
        return new RecapSummary(
                positive(played.size()),
                positive(goals),
                perMatch,
                positive(teams.size()),
                positive(book.players.size()),
                positive(tournaments.size())
        );
    }

    private static RecapAttack attack(
            PlayerBook book,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        List<PlayerTally> ranked = book.players.values().stream()
                .filter(tally -> tally.goals > 0)
                .sorted(Comparator
                        .comparingInt((PlayerTally tally) -> tally.goals).reversed()
                        .thenComparing(tally -> playerName(profiles.get(tally.playerId)), Comparator.nullsLast(String::compareTo))
                        .thenComparing(tally -> tally.playerId))
                .limit(3)
                .toList();
        List<RecapScorer> scorers = ranked.isEmpty() ? null : ranked.stream()
                .map(tally -> new RecapScorer(
                        tally.playerId,
                        playerName(profiles.get(tally.playerId)),
                        teamName(teams, tally.teamId),
                        tally.goals,
                        positive(tally.appearances),
                        avatars.get(tally.playerId)
                ))
                .toList();

        PlayerTally assister = book.players.values().stream()
                .filter(tally -> tally.assists > 0)
                .max(Comparator
                        .comparingInt((PlayerTally tally) -> tally.assists)
                        .thenComparing(tally -> playerName(profiles.get(tally.playerId)), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        RecapAssister topAssister = assister == null ? null : new RecapAssister(
                assister.playerId,
                playerName(profiles.get(assister.playerId)),
                teamName(teams, assister.teamId),
                assister.assists,
                avatar(avatars, assister.playerId)
        );

        PlayerTally contributions = book.players.values().stream()
                .filter(tally -> tally.goals + tally.assists > 0)
                .max(Comparator
                        .comparingInt((PlayerTally tally) -> tally.goals + tally.assists)
                        .thenComparingInt(tally -> tally.goals)
                        .thenComparing(tally -> playerName(profiles.get(tally.playerId)), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        RecapContributions topContributions = contributions == null ? null : new RecapContributions(
                contributions.playerId,
                playerName(profiles.get(contributions.playerId)),
                teamName(teams, contributions.teamId),
                positive(contributions.goals),
                positive(contributions.assists),
                contributions.goals + contributions.assists,
                avatar(avatars, contributions.playerId)
        );

        DuoTally duo = book.duos.values().stream()
                .filter(row -> row.goals > 0)
                .max(Comparator
                        .comparingInt((DuoTally row) -> row.goals)
                        .thenComparing(row -> playerName(profiles.get(row.scorerId)), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        RecapDuo topDuo = duo == null ? null : new RecapDuo(
                playerName(profiles.get(duo.scorerId)),
                playerName(profiles.get(duo.assisterId)),
                teamName(teams, duo.teamId),
                duo.goals,
                avatar(avatars, duo.scorerId),
                avatar(avatars, duo.assisterId)
        );
        return new RecapAttack(scorers, topAssister, topContributions, topDuo);
    }

    private static RecapGoalRecords goalRecords(
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        MatchEvent fastest = null;
        Match fastestMatch = null;
        MatchEvent latest = null;
        Match latestMatch = null;
        RecapMatchHaul haul = null;
        int haulGoals = 0;

        for (Match match : open) {
            Map<UUID, Integer> goalsByPlayer = new HashMap<>();
            Map<UUID, UUID> teamByPlayer = new HashMap<>();
            for (MatchEvent event : eventsByMatch.getOrDefault(match.getId(), List.of())) {
                if (event.getEventType() != MatchEventType.GOAL || event.getPlayerId() == null) {
                    continue;
                }
                if (!OwnGoals.is(event)) {
                    goalsByPlayer.merge(event.getPlayerId(), 1, Integer::sum);
                    if (event.getTeamId() != null) {
                        teamByPlayer.put(event.getPlayerId(), event.getTeamId());
                    }
                }
                if (!timed(event)) {
                    continue;
                }
                if (event.getPeriod() != null && event.getPeriod() == 1) {
                    if (fastest == null || event.getGameTime() < fastest.getGameTime()) {
                        fastest = event;
                        fastestMatch = match;
                    }
                }
                if (latest == null || event.getGameTime() > latest.getGameTime()) {
                    latest = event;
                    latestMatch = match;
                }
            }
            for (Map.Entry<UUID, Integer> entry : goalsByPlayer.entrySet()) {
                if (entry.getValue() > haulGoals) {
                    haulGoals = entry.getValue();
                    haul = new RecapMatchHaul(
                            entry.getKey(),
                            playerName(profiles.get(entry.getKey())),
                            teamName(teams, teamByPlayer.get(entry.getKey())),
                            match.getId(),
                            teamName(teams, match.getHomeTeamId()),
                            teamName(teams, match.getAwayTeamId()),
                            match.getHomeScore(),
                            match.getAwayScore(),
                            entry.getValue(),
                            avatar(avatars, entry.getKey())
                    );
                }
            }
        }
        if (haulGoals <= 0) {
            haul = null;
        }
        return new RecapGoalRecords(
                timedGoal(fastest, fastestMatch, profiles, teams, avatars),
                timedGoal(latest, latestMatch, profiles, teams, avatars),
                haul
        );
    }

    private static RecapTimedGoal timedGoal(
            MatchEvent event,
            Match match,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        if (event == null || match == null || event.getPlayerId() == null) {
            return null;
        }
        return new RecapTimedGoal(
                event.getPlayerId(),
                playerName(profiles.get(event.getPlayerId())),
                teamName(teams, event.getTeamId()),
                match.getId(),
                teamName(teams, match.getHomeTeamId()),
                teamName(teams, match.getAwayTeamId()),
                match.getHomeScore(),
                match.getAwayScore(),
                event.getGameTime(),
                event.getPeriod(),
                avatar(avatars, event.getPlayerId()),
                teamLogo(teams, match.getHomeTeamId()),
                teamLogo(teams, match.getAwayTeamId())
        );
    }

    private static RecapGoalsByTime goalsByTime(List<Match> open, Map<UUID, List<MatchEvent>> eventsByMatch) {
        int[] counts = new int[BUCKET_FROM.length];
        int firstHalf = 0;
        int secondHalf = 0;
        int lastTwo = 0;
        int timedGoals = 0;
        for (Match match : open) {
            int length = MatchClock.periodLength(match);
            int periods = match.getPeriodCount() > 0 ? match.getPeriodCount() : MatchClock.DEFAULT_PERIOD_COUNT;
            int duration = periods * length;
            for (MatchEvent event : eventsByMatch.getOrDefault(match.getId(), List.of())) {
                if (event.getEventType() != MatchEventType.GOAL || !timed(event)) {
                    continue;
                }
                int period = event.getPeriod() == null ? 1 : Math.max(1, event.getPeriod());
                int kickoff = MatchClock.toKickoffSeconds(event.getGameTime(), period, length);
                int minute = MatchClock.displayMinute(kickoff, length);
                counts[bucketIndex(minute)]++;
                timedGoals++;
                if (firstHalf(event, kickoff, length)) {
                    firstHalf++;
                } else {
                    secondHalf++;
                }
                if (kickoff >= duration - 120) {
                    lastTwo++;
                }
            }
        }
        if (timedGoals == 0) {
            return null;
        }
        List<RecapTimeBucket> buckets = new ArrayList<>();
        RecapTimeBucket productive = null;
        for (int i = 0; i < BUCKET_FROM.length; i++) {
            RecapTimeBucket bucket = bucket(i, counts[i]);
            buckets.add(bucket);
            if (counts[i] > 0 && (productive == null || counts[i] > productive.goals())) {
                productive = bucket;
            }
        }
        return new RecapGoalsByTime(
                buckets,
                productive,
                positive(firstHalf),
                positive(secondHalf),
                share(firstHalf, timedGoals),
                share(secondHalf, timedGoals),
                positive(lastTwo)
        );
    }

    private static boolean firstHalf(MatchEvent event, int kickoff, int periodLength) {
        if (event.getPeriod() != null) {
            return event.getPeriod() <= 1;
        }
        return kickoff < periodLength;
    }

    private static int bucketIndex(int minute) {
        if (minute >= 40) {
            return BUCKET_FROM.length - 1;
        }
        return Math.max(0, minute) / 5;
    }

    private static RecapTimeBucket bucket(int index, int goals) {
        Integer toMinute = index == BUCKET_FROM.length - 1 ? null : BUCKET_FROM[index] + 5;
        return new RecapTimeBucket(BUCKET_FROM[index], toMinute, BUCKET_LABEL[index], positive(goals));
    }

    private static Double share(int part, int total) {
        if (part <= 0 || total <= 0) {
            return null;
        }
        double value = Math.round((part * 1000.0) / total) / 10.0;
        return value == 0.0 ? null : value;
    }

    private static RecapTeamRecords teamRecords(List<Match> open, Map<UUID, Team> teams) {
        Map<UUID, TeamTally> table = new HashMap<>();
        List<Match> ordered = open.stream()
                .sorted(Comparator.comparing(RecapCalculator::matchTime, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(Match::getId))
                .toList();
        for (Match match : ordered) {
            TeamTally home = table.computeIfAbsent(match.getHomeTeamId(), TeamTally::new);
            TeamTally away = table.computeIfAbsent(match.getAwayTeamId(), TeamTally::new);
            home.matches++;
            away.matches++;
            home.goalsFor += match.getHomeScore();
            home.goalsAgainst += match.getAwayScore();
            away.goalsFor += match.getAwayScore();
            away.goalsAgainst += match.getHomeScore();
            if (match.getAwayScore() == 0) {
                home.cleanSheets++;
            }
            if (match.getHomeScore() == 0) {
                away.cleanSheets++;
            }
            if (match.getHomeScore() > match.getAwayScore()) {
                home.streak++;
                home.bestStreak = Math.max(home.bestStreak, home.streak);
                away.streak = 0;
            } else if (match.getAwayScore() > match.getHomeScore()) {
                away.streak++;
                away.bestStreak = Math.max(away.bestStreak, away.streak);
                home.streak = 0;
            } else {
                home.streak = 0;
                away.streak = 0;
            }
        }

        TeamTally attack = table.values().stream()
                .filter(row -> row.goalsFor > 0)
                .max(Comparator.comparingInt((TeamTally row) -> row.goalsFor)
                        .thenComparing(row -> teamName(teams, row.teamId), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        RecapTeamAttack bestAttack = attack == null ? null : new RecapTeamAttack(
                attack.teamId, teamName(teams, attack.teamId), attack.goalsFor, teamLogo(teams, attack.teamId));

        TeamTally defense = table.values().stream()
                .filter(row -> row.matches >= 3)
                .min(Comparator
                        .comparingDouble((TeamTally row) -> row.goalsAgainst / (double) row.matches)
                        .thenComparing(Comparator.comparingInt((TeamTally row) -> row.cleanSheets).reversed())
                        .thenComparing(row -> teamName(teams, row.teamId), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        RecapTeamDefense bestDefense = null;
        if (defense != null) {
            double average = Math.round((defense.goalsAgainst * 100.0) / defense.matches) / 100.0;
            bestDefense = new RecapTeamDefense(
                    defense.teamId,
                    teamName(teams, defense.teamId),
                    average,
                    positive(defense.cleanSheets),
                    defense.matches,
                    teamLogo(teams, defense.teamId)
            );
        }

        TeamTally streak = table.values().stream()
                .filter(row -> row.bestStreak > 0)
                .max(Comparator.comparingInt((TeamTally row) -> row.bestStreak)
                        .thenComparing(row -> teamName(teams, row.teamId), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        RecapWinStreak longest = streak == null ? null : new RecapWinStreak(
                streak.teamId, teamName(teams, streak.teamId), streak.bestStreak, teamLogo(teams, streak.teamId));
        return new RecapTeamRecords(bestAttack, bestDefense, longest);
    }

    private static RecapMatchRecords matchRecords(
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, Team> teams
    ) {
        Match highest = null;
        int highestGoals = 0;
        Match biggest = null;
        int biggestDiff = 0;
        RecapComeback comeback = null;
        int bestDeficit = 0;

        for (Match match : open) {
            int goals = match.getHomeScore() + match.getAwayScore();
            if (goals > highestGoals) {
                highestGoals = goals;
                highest = match;
            }
            int diff = Math.abs(match.getHomeScore() - match.getAwayScore());
            if (diff > biggestDiff) {
                biggestDiff = diff;
                biggest = match;
            }
            Comeback found = comebackOf(match, eventsByMatch.getOrDefault(match.getId(), List.of()), teams);
            if (found != null && found.deficit > bestDeficit) {
                bestDeficit = found.deficit;
                comeback = found.record;
            }
        }

        RecapMatchScore highestScoring = highest == null || highestGoals <= 0 ? null : new RecapMatchScore(
                highest.getId(),
                teamName(teams, highest.getHomeTeamId()),
                teamName(teams, highest.getAwayTeamId()),
                highest.getHomeScore(),
                highest.getAwayScore(),
                highestGoals,
                teamLogo(teams, highest.getHomeTeamId()),
                teamLogo(teams, highest.getAwayTeamId())
        );
        RecapBiggestWin biggestWin = null;
        if (biggest != null && biggestDiff > 0) {
            boolean homeWon = biggest.getHomeScore() > biggest.getAwayScore();
            biggestWin = new RecapBiggestWin(
                    biggest.getId(),
                    teamName(teams, biggest.getHomeTeamId()),
                    teamName(teams, biggest.getAwayTeamId()),
                    biggest.getHomeScore(),
                    biggest.getAwayScore(),
                    biggestDiff,
                    teamName(teams, homeWon ? biggest.getHomeTeamId() : biggest.getAwayTeamId()),
                    teamLogo(teams, biggest.getHomeTeamId()),
                    teamLogo(teams, biggest.getAwayTeamId())
            );
        }
        return new RecapMatchRecords(highestScoring, biggestWin, comeback, mostCommonScore(open));
    }

    private static Comeback comebackOf(Match match, List<MatchEvent> events, Map<UUID, Team> teams) {
        List<MatchEvent> goals = events.stream()
                .filter(event -> event.getEventType() == MatchEventType.GOAL && !event.isVoided())
                .sorted(goalOrder())
                .toList();
        int home = 0;
        int away = 0;
        int homeDeficit = 0;
        int awayDeficit = 0;
        for (MatchEvent event : goals) {
            if (event.getTeamId() == null) {
                continue;
            }
            boolean ownGoal = OwnGoals.is(event);
            if (match.getHomeTeamId().equals(event.getTeamId())) {
                if (ownGoal) {
                    away++;
                } else {
                    home++;
                }
            } else if (match.getAwayTeamId().equals(event.getTeamId())) {
                if (ownGoal) {
                    home++;
                } else {
                    away++;
                }
            } else {
                continue;
            }
            homeDeficit = Math.max(homeDeficit, away - home);
            awayDeficit = Math.max(awayDeficit, home - away);
        }
        if (home != match.getHomeScore() || away != match.getAwayScore()) {
            return null;
        }
        boolean draw = match.getHomeScore() == match.getAwayScore();
        boolean homeWin = match.getHomeScore() > match.getAwayScore();
        boolean awayWin = match.getAwayScore() > match.getHomeScore();
        int recovered = 0;
        UUID teamId = null;
        String result = null;
        if ((homeWin || draw) && homeDeficit > recovered) {
            recovered = homeDeficit;
            teamId = match.getHomeTeamId();
            result = homeWin ? "win" : "draw";
        }
        if ((awayWin || draw) && awayDeficit > recovered) {
            recovered = awayDeficit;
            teamId = match.getAwayTeamId();
            result = awayWin ? "win" : "draw";
        }
        if (recovered <= 0 || teamId == null) {
            return null;
        }
        int scored = teamId.equals(match.getHomeTeamId()) ? match.getHomeScore() : match.getAwayScore();
        if (recovered > scored) {
            return null;
        }
        return new Comeback(recovered, new RecapComeback(
                match.getId(),
                teamName(teams, match.getHomeTeamId()),
                teamName(teams, match.getAwayTeamId()),
                match.getHomeScore(),
                match.getAwayScore(),
                recovered,
                teamName(teams, teamId),
                result,
                teamLogo(teams, match.getHomeTeamId()),
                teamLogo(teams, match.getAwayTeamId())
        ));
    }

    private static RecapGoalkeepers goalkeepers(
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, List<MatchLineupPlayer>> lineupsByMatch,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        Map<UUID, Integer> sheets = new HashMap<>();
        Map<UUID, UUID> keeperTeam = new HashMap<>();
        for (Match match : open) {
            countCleanSheet(match, match.getHomeTeamId(), match.getAwayScore() == 0, eventsByMatch, lineupsByMatch, profiles, sheets, keeperTeam);
            countCleanSheet(match, match.getAwayTeamId(), match.getHomeScore() == 0, eventsByMatch, lineupsByMatch, profiles, sheets, keeperTeam);
        }
        UUID bestKeeper = sheets.entrySet().stream()
                .filter(entry -> entry.getValue() > 0)
                .max(Map.Entry.<UUID, Integer>comparingByValue()
                        .thenComparing(entry -> playerName(profiles.get(entry.getKey())), Comparator.nullsLast(String::compareTo)))
                .map(Map.Entry::getKey)
                .orElse(null);
        RecapCleanSheets mostSheets = bestKeeper == null ? null : new RecapCleanSheets(
                bestKeeper,
                playerName(profiles.get(bestKeeper)),
                teamName(teams, keeperTeam.get(bestKeeper)),
                sheets.get(bestKeeper),
                avatar(avatars, bestKeeper)
        );
        return new RecapGoalkeepers(mostSheets);
    }

    private static void countCleanSheet(
            Match match,
            UUID teamId,
            boolean clean,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, List<MatchLineupPlayer>> lineupsByMatch,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Integer> sheets,
            Map<UUID, UUID> keeperTeam
    ) {
        if (!clean) {
            return;
        }
        UUID designated = teamId.equals(match.getHomeTeamId()) ? match.getHomeGoalkeeperId() : match.getAwayGoalkeeperId();
        if (designated != null) {
            sheets.merge(designated, 1, Integer::sum);
            keeperTeam.putIfAbsent(designated, teamId);
            return;
        }
        List<UUID> keepers = lineupsByMatch.getOrDefault(match.getId(), List.of()).stream()
                .filter(row -> teamId.equals(row.getTeamId()))
                .map(MatchLineupPlayer::getPlayerId)
                .filter(playerId -> looksLikeGoalkeeper(positionOf(profiles, playerId)))
                .distinct()
                .toList();
        if (keepers.isEmpty()) {
            eventsByMatch.getOrDefault(match.getId(), List.of()).stream()
                    .filter(event -> teamId.equals(event.getTeamId()) && event.getPlayerId() != null)
                    .map(MatchEvent::getPlayerId)
                    .distinct()
                    .filter(playerId -> looksLikeGoalkeeper(positionOf(profiles, playerId)))
                    .forEach(playerId -> {
                        sheets.merge(playerId, 1, Integer::sum);
                        keeperTeam.putIfAbsent(playerId, teamId);
                    });
            return;
        }
        for (UUID keeperId : keepers) {
            sheets.merge(keeperId, 1, Integer::sum);
            keeperTeam.putIfAbsent(keeperId, teamId);
        }
    }

    private static RecapDiscipline discipline(
            List<Match> played,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, Team> teams
    ) {
        int yellow = 0;
        int red = 0;
        Match hottest = null;
        int hottestCards = 0;
        Map<UUID, TeamTally> table = new HashMap<>();
        for (Match match : played) {
            int cards = 0;
            for (MatchEvent event : eventsByMatch.getOrDefault(match.getId(), List.of())) {
                if (event.getEventType() == MatchEventType.YELLOW_CARD) {
                    yellow++;
                    cards++;
                    if (event.getTeamId() != null) {
                        table.computeIfAbsent(event.getTeamId(), TeamTally::new).cards++;
                    }
                } else if (event.getEventType() == MatchEventType.RED_CARD) {
                    red++;
                    cards++;
                    if (event.getTeamId() != null) {
                        table.computeIfAbsent(event.getTeamId(), TeamTally::new).cards++;
                    }
                }
            }
            table.computeIfAbsent(match.getHomeTeamId(), TeamTally::new).matches++;
            table.computeIfAbsent(match.getAwayTeamId(), TeamTally::new).matches++;
            if (cards > hottestCards) {
                hottestCards = cards;
                hottest = match;
            }
        }
        RecapHottestMatch hottestMatch = hottest == null || hottestCards <= 0 ? null : new RecapHottestMatch(
                hottest.getId(),
                teamName(teams, hottest.getHomeTeamId()),
                teamName(teams, hottest.getAwayTeamId()),
                hottest.getHomeScore(),
                hottest.getAwayScore(),
                hottestCards
        );
        TeamTally cleanest = table.values().stream()
                .filter(row -> row.matches >= 3)
                .min(Comparator
                        .comparingDouble((TeamTally row) -> row.cards / (double) row.matches)
                        .thenComparing(row -> teamName(teams, row.teamId), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        RecapCleanestTeam cleanestTeam = null;
        if (cleanest != null) {
            double average = Math.round((cleanest.cards * 100.0) / cleanest.matches) / 100.0;
            if (average > 0) {
                cleanestTeam = new RecapCleanestTeam(
                        cleanest.teamId,
                        teamName(teams, cleanest.teamId),
                        average,
                        cleanest.matches,
                        cleanest.cards
                );
            }
        }
        return new RecapDiscipline(positive(yellow), positive(red), hottestMatch, cleanestTeam);
    }

    private static RecapFunStats funStats(
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            PlayerBook book,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        RecapGoalsPerMatch bestRate = bestGoalsPerMatch(book, profiles, teams, avatars);
        RecapHatTricks hatTricks = hatTricks(open, eventsByMatch, book, profiles, teams, avatars);
        RecapIronMan ironMan = ironMan(book, profiles, teams, avatars);
        RecapFairPlayTeam fairPlay = fairPlayTeam(open, eventsByMatch, teams);
        RecapHottestDay hottestDay = hottestDay(open);
        return new RecapFunStats(bestRate, hatTricks, ironMan, fairPlay, hottestDay);
    }

    private static RecapGoalsPerMatch bestGoalsPerMatch(
            PlayerBook book,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        PlayerTally best = book.players.values().stream()
                .filter(tally -> tally.appearances >= 5)
                .max(Comparator
                        .comparingDouble((PlayerTally tally) -> tally.goals / (double) tally.appearances)
                        .thenComparingInt(tally -> tally.goals)
                        .thenComparingInt(tally -> tally.appearances)
                        .thenComparing(tally -> playerName(profiles.get(tally.playerId)), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        if (best == null) {
            return null;
        }
        return new RecapGoalsPerMatch(
                best.playerId,
                playerName(profiles.get(best.playerId)),
                teamName(teams, best.teamId),
                avatar(avatars, best.playerId),
                best.goals,
                best.appearances,
                oneDecimal(best.goals / (double) best.appearances)
        );
    }

    private static RecapHatTricks hatTricks(
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            PlayerBook book,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        if (open.isEmpty()) {
            return null;
        }
        Map<UUID, Integer> byPlayer = new HashMap<>();
        int total = 0;
        for (Match match : open) {
            Map<UUID, Integer> goals = new HashMap<>();
            for (MatchEvent event : eventsByMatch.getOrDefault(match.getId(), List.of())) {
                if (event.getEventType() != MatchEventType.GOAL || event.getPlayerId() == null || OwnGoals.is(event)) {
                    continue;
                }
                goals.merge(event.getPlayerId(), 1, Integer::sum);
            }
            for (Map.Entry<UUID, Integer> entry : goals.entrySet()) {
                if (entry.getValue() >= 3) {
                    total++;
                    byPlayer.merge(entry.getKey(), 1, Integer::sum);
                }
            }
        }
        RecapHatTrickLeader leader = null;
        if (total > 0) {
            UUID bestId = byPlayer.entrySet().stream()
                    .max(Map.Entry.<UUID, Integer>comparingByValue()
                            .thenComparing(entry -> playerName(profiles.get(entry.getKey())), Comparator.nullsLast(String::compareTo)))
                    .map(Map.Entry::getKey)
                    .orElse(null);
            if (bestId != null) {
                PlayerTally tally = book.players.get(bestId);
                leader = new RecapHatTrickLeader(
                        bestId,
                        playerName(profiles.get(bestId)),
                        teamName(teams, tally == null ? null : tally.teamId),
                        avatar(avatars, bestId),
                        byPlayer.get(bestId)
                );
            }
        }
        return new RecapHatTricks(total, leader);
    }

    private static RecapIronMan ironMan(
            PlayerBook book,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        PlayerTally best = book.players.values().stream()
                .filter(tally -> tally.appearances > 0)
                .max(Comparator
                        .comparingInt((PlayerTally tally) -> tally.appearances)
                        .thenComparing(tally -> playerName(profiles.get(tally.playerId)), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        if (best == null) {
            return null;
        }
        return new RecapIronMan(
                best.playerId,
                playerName(profiles.get(best.playerId)),
                teamName(teams, best.teamId),
                avatar(avatars, best.playerId),
                best.appearances
        );
    }

    private static RecapFairPlayTeam fairPlayTeam(
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, Team> teams
    ) {
        Map<UUID, TeamTally> table = new HashMap<>();
        for (Match match : open) {
            table.computeIfAbsent(match.getHomeTeamId(), TeamTally::new).matches++;
            table.computeIfAbsent(match.getAwayTeamId(), TeamTally::new).matches++;
            for (MatchEvent event : eventsByMatch.getOrDefault(match.getId(), List.of())) {
                if (event.getTeamId() == null) {
                    continue;
                }
                if (event.getEventType() == MatchEventType.YELLOW_CARD || event.getEventType() == MatchEventType.RED_CARD) {
                    table.computeIfAbsent(event.getTeamId(), TeamTally::new).cards++;
                }
            }
        }
        TeamTally fairest = table.values().stream()
                .filter(row -> row.matches >= 5)
                .min(Comparator
                        .comparingDouble((TeamTally row) -> row.cards / (double) row.matches)
                        .thenComparing(Comparator.comparingInt((TeamTally row) -> row.matches).reversed())
                        .thenComparing(row -> teamName(teams, row.teamId), Comparator.nullsLast(String::compareTo)))
                .orElse(null);
        if (fairest == null) {
            return null;
        }
        return new RecapFairPlayTeam(
                fairest.teamId,
                teamName(teams, fairest.teamId),
                teamLogo(teams, fairest.teamId),
                fairest.cards,
                fairest.matches,
                oneDecimal(fairest.cards / (double) fairest.matches)
        );
    }

    private static RecapHottestDay hottestDay(List<Match> open) {
        Map<LocalDate, DayTally> days = new HashMap<>();
        for (Match match : open) {
            Instant when = matchTime(match);
            if (when == null) {
                continue;
            }
            LocalDate date = when.atZone(MOSCOW).toLocalDate();
            DayTally tally = days.computeIfAbsent(date, ignored -> new DayTally());
            tally.matches++;
            tally.goals += match.getHomeScore() + match.getAwayScore();
        }
        Map.Entry<LocalDate, DayTally> hottest = days.entrySet().stream()
                .max(Comparator
                        .comparingInt((Map.Entry<LocalDate, DayTally> entry) -> entry.getValue().goals)
                        .thenComparingInt(entry -> entry.getValue().matches)
                        .thenComparing(Map.Entry::getKey, Comparator.reverseOrder()))
                .orElse(null);
        if (hottest == null) {
            return null;
        }
        return new RecapHottestDay(
                hottest.getKey().toString(),
                hottest.getValue().goals,
                hottest.getValue().matches
        );
    }

    private static RecapCommonScore mostCommonScore(List<Match> open) {
        if (open.isEmpty()) {
            return null;
        }
        Map<String, ScoreTally> tallies = new HashMap<>();
        for (Match match : open) {
            int high = Math.max(match.getHomeScore(), match.getAwayScore());
            int low = Math.min(match.getHomeScore(), match.getAwayScore());
            String score = high + ":" + low;
            ScoreTally tally = tallies.computeIfAbsent(score, ignored -> new ScoreTally(high, low));
            tally.count++;
        }
        ScoreTally best = tallies.values().stream()
                .max(Comparator
                        .comparingInt((ScoreTally tally) -> tally.count)
                        .thenComparingInt(tally -> tally.high + tally.low)
                        .thenComparingInt(tally -> tally.high)
                        .thenComparingInt(tally -> tally.low))
                .orElse(null);
        if (best == null) {
            return null;
        }
        return new RecapCommonScore(best.high + ":" + best.low, best.count);
    }

    private static RecapMatchHaul bestMatchFor(
            UUID playerId,
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        RecapMatchHaul best = null;
        int bestGoals = 0;
        for (Match match : open) {
            int goals = 0;
            UUID teamId = null;
            for (MatchEvent event : eventsByMatch.getOrDefault(match.getId(), List.of())) {
                if (event.getEventType() == MatchEventType.GOAL
                        && !OwnGoals.is(event)
                        && playerId.equals(event.getPlayerId())) {
                    goals++;
                    if (event.getTeamId() != null) {
                        teamId = event.getTeamId();
                    }
                }
            }
            if (goals > bestGoals) {
                bestGoals = goals;
                best = new RecapMatchHaul(
                        playerId,
                        playerName(profiles.get(playerId)),
                        teamName(teams, teamId),
                        match.getId(),
                        teamName(teams, match.getHomeTeamId()),
                        teamName(teams, match.getAwayTeamId()),
                        match.getHomeScore(),
                        match.getAwayScore(),
                        goals,
                        avatar(avatars, playerId)
                );
            }
        }
        return bestGoals > 0 ? best : null;
    }

    private static PlayerBook tallyPlayers(
            List<Match> open,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, List<MatchLineupPlayer>> lineupsByMatch
    ) {
        PlayerBook book = new PlayerBook();
        for (Match match : open) {
            Set<UUID> appeared = new HashSet<>();
            for (MatchLineupPlayer row : lineupsByMatch.getOrDefault(match.getId(), List.of())) {
                if (row.getPlayerId() == null) {
                    continue;
                }
                PlayerTally tally = book.players.computeIfAbsent(row.getPlayerId(), PlayerTally::new);
                appeared.add(row.getPlayerId());
                if (row.getTeamId() != null) {
                    tally.teamId = row.getTeamId();
                }
            }
            for (MatchEvent event : eventsByMatch.getOrDefault(match.getId(), List.of())) {
                if (event.getPlayerId() != null) {
                    PlayerTally tally = book.players.computeIfAbsent(event.getPlayerId(), PlayerTally::new);
                    appeared.add(event.getPlayerId());
                    if (event.getTeamId() != null) {
                        tally.teamId = event.getTeamId();
                    }
                    switch (event.getEventType()) {
                        case GOAL -> {
                            if (!OwnGoals.is(event)) {
                                tally.goals++;
                            }
                        }
                        case ASSIST -> tally.assists++;
                        default -> {
                        }
                    }
                }
                if (event.getEventType() == MatchEventType.GOAL
                        && !OwnGoals.is(event)
                        && event.getSecondaryPlayerId() != null) {
                    PlayerTally assist = book.players.computeIfAbsent(event.getSecondaryPlayerId(), PlayerTally::new);
                    assist.assists++;
                    appeared.add(event.getSecondaryPlayerId());
                    if (event.getTeamId() != null) {
                        assist.teamId = event.getTeamId();
                    }
                    if (event.getPlayerId() != null) {
                        String key = event.getPlayerId() + ":" + event.getSecondaryPlayerId();
                        DuoTally duo = book.duos.computeIfAbsent(key, ignored -> new DuoTally(event.getPlayerId(), event.getSecondaryPlayerId()));
                        duo.goals++;
                        if (event.getTeamId() != null) {
                            duo.teamId = event.getTeamId();
                        }
                    }
                }
            }
            for (UUID playerId : appeared) {
                book.players.computeIfAbsent(playerId, PlayerTally::new).appearances++;
            }
        }
        book.players.entrySet().removeIf(entry -> entry.getValue().appearances < 1);
        return book;
    }

    private static Comparator<MatchEvent> goalOrder() {
        return Comparator
                .comparing(MatchEvent::getGameTime, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(MatchEvent::getTimestamp, Comparator.nullsLast(Comparator.naturalOrder()))
                .thenComparing(MatchEvent::getId, Comparator.nullsLast(Comparator.naturalOrder()));
    }

    static String playerName(PlayerProfile profile) {
        if (profile == null) {
            return null;
        }
        String last = profile.getLastName() == null ? "" : profile.getLastName().trim();
        String first = profile.getFirstName() == null ? "" : profile.getFirstName().trim();
        String legal = (last + " " + first).trim();
        if (!legal.isEmpty()) {
            return legal;
        }
        if (profile.getDisplayName() != null && !profile.getDisplayName().isBlank()) {
            return profile.getDisplayName().trim();
        }
        return null;
    }

    static String teamName(Map<UUID, Team> teams, UUID teamId) {
        if (teamId == null) {
            return null;
        }
        Team team = teams.get(teamId);
        if (team == null || team.getName() == null || team.getName().isBlank()) {
            return null;
        }
        return team.getName();
    }

    static String teamLogo(Map<UUID, Team> teams, UUID teamId) {
        if (teamId == null) {
            return null;
        }
        Team team = teams.get(teamId);
        if (team == null || team.getLogoUrl() == null || team.getLogoUrl().isBlank()) {
            return null;
        }
        return team.getLogoUrl().trim();
    }

    static String avatar(Map<UUID, String> avatars, UUID playerId) {
        if (playerId == null || avatars == null) {
            return null;
        }
        String url = avatars.get(playerId);
        if (url == null || url.isBlank()) {
            return null;
        }
        return url;
    }

    private static Double oneDecimal(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    static boolean looksLikeGoalkeeper(String position) {
        if (position == null || position.isBlank()) {
            return false;
        }
        String value = position.toLowerCase();
        return value.contains("gk")
                || value.contains("goal")
                || value.contains("вратар")
                || value.matches(".*\\bвр\\b.*")
                || value.contains("keeper");
    }

    private static String positionOf(Map<UUID, PlayerProfile> profiles, UUID playerId) {
        PlayerProfile profile = profiles.get(playerId);
        return profile == null ? null : profile.getPosition();
    }

    private static Integer positive(int value) {
        return value > 0 ? value : null;
    }

    private static boolean emptySummary(RecapSummary summary) {
        return summary.matchesPlayed() == null
                && summary.goals() == null
                && summary.goalsPerMatch() == null
                && summary.teams() == null
                && summary.players() == null
                && summary.tournamentsCount() == null;
    }

    private static boolean emptyAttack(RecapAttack attack) {
        return attack.topScorers() == null
                && attack.topAssister() == null
                && attack.topGoalContributions() == null
                && attack.topDuo() == null;
    }

    private static boolean emptyGoals(RecapGoalRecords records) {
        return records.fastestGoal() == null && records.latestGoal() == null && records.bestSingleMatchPerformance() == null;
    }

    private static boolean emptyTeams(RecapTeamRecords records) {
        return records.bestAttack() == null && records.bestDefense() == null && records.longestWinStreak() == null;
    }

    private static boolean emptyMatches(RecapMatchRecords records) {
        return records.highestScoringMatch() == null
                && records.biggestWin() == null
                && records.biggestComeback() == null
                && records.mostCommonScore() == null;
    }

    private static boolean emptyFun(RecapFunStats stats) {
        return stats.bestGoalsPerMatch() == null
                && stats.hatTricks() == null
                && stats.ironMan() == null
                && stats.fairPlayTeam() == null
                && stats.hottestDay() == null;
    }

    private static boolean emptyKeepers(RecapGoalkeepers records) {
        return records.mostCleanSheets() == null;
    }

    private static boolean emptyDiscipline(RecapDiscipline records) {
        return records.totalYellowCards() == null
                && records.totalRedCards() == null
                && records.hottestMatch() == null
                && records.cleanestTeam() == null;
    }

    private static final class PlayerBook {
        private final Map<UUID, PlayerTally> players = new HashMap<>();
        private final Map<String, DuoTally> duos = new HashMap<>();
    }

    private static final class PlayerTally {
        private final UUID playerId;
        private int goals;
        private int assists;
        private int appearances;
        private UUID teamId;

        private PlayerTally(UUID playerId) {
            this.playerId = playerId;
        }
    }

    private static final class DuoTally {
        private final UUID scorerId;
        private final UUID assisterId;
        private int goals;
        private UUID teamId;

        private DuoTally(UUID scorerId, UUID assisterId) {
            this.scorerId = scorerId;
            this.assisterId = assisterId;
        }
    }

    private static final class TeamTally {
        private final UUID teamId;
        private int matches;
        private int goalsFor;
        private int goalsAgainst;
        private int cleanSheets;
        private int streak;
        private int bestStreak;
        private int cards;

        private TeamTally(UUID teamId) {
            this.teamId = teamId;
        }
    }

    private record Comeback(int deficit, RecapComeback record) {
    }

    private static final class DayTally {
        private int goals;
        private int matches;
    }

    private static final class ScoreTally {
        private final int high;
        private final int low;
        private int count;

        private ScoreTally(int high, int low) {
            this.high = high;
            this.low = low;
        }
    }
}
