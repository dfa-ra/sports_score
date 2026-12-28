package com.studentleague.recap;

import com.studentleague.matches.domain.MatchStatus;
import com.studentleague.matches.entity.Match;
import com.studentleague.matches.entity.MatchAnalystStats;
import com.studentleague.matches.entity.MatchEvent;
import com.studentleague.matches.entity.MatchLineupPlayer;
import com.studentleague.matches.repository.MatchAnalystStatsRepository;
import com.studentleague.matches.repository.MatchEventRepository;
import com.studentleague.matches.repository.MatchLineupPlayerRepository;
import com.studentleague.matches.repository.MatchRepository;
import com.studentleague.players.entity.PlayerProfile;
import com.studentleague.players.repository.PlayerProfileRepository;
import com.studentleague.recap.dto.RecapResponse;
import com.studentleague.recap.dto.RecapResponse.RecapPersonal;
import com.studentleague.security.UserPrincipal;
import com.studentleague.teams.entity.Team;
import com.studentleague.teams.repository.TeamRepository;
import com.studentleague.tournaments.domain.TournamentStatus;
import com.studentleague.tournaments.entity.Tournament;
import com.studentleague.tournaments.repository.TournamentRepository;
import com.studentleague.users.entity.User;
import com.studentleague.users.repository.UserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class RecapService {

    private static final List<TournamentStatus> PUBLIC = List.of(
            TournamentStatus.REGISTRATION,
            TournamentStatus.ACTIVE,
            TournamentStatus.FINISHED
    );

    private final TournamentRepository tournamentRepository;
    private final MatchRepository matchRepository;
    private final MatchEventRepository matchEventRepository;
    private final MatchLineupPlayerRepository lineupPlayerRepository;
    private final MatchAnalystStatsRepository analystStatsRepository;
    private final PlayerProfileRepository playerProfileRepository;
    private final TeamRepository teamRepository;
    private final UserRepository userRepository;
    private final RecapCache recapCache;

    public RecapService(
            TournamentRepository tournamentRepository,
            MatchRepository matchRepository,
            MatchEventRepository matchEventRepository,
            MatchLineupPlayerRepository lineupPlayerRepository,
            MatchAnalystStatsRepository analystStatsRepository,
            PlayerProfileRepository playerProfileRepository,
            TeamRepository teamRepository,
            UserRepository userRepository,
            RecapCache recapCache
    ) {
        this.tournamentRepository = tournamentRepository;
        this.matchRepository = matchRepository;
        this.matchEventRepository = matchEventRepository;
        this.lineupPlayerRepository = lineupPlayerRepository;
        this.analystStatsRepository = analystStatsRepository;
        this.playerProfileRepository = playerProfileRepository;
        this.teamRepository = teamRepository;
        this.userRepository = userRepository;
        this.recapCache = recapCache;
    }

    @Transactional(readOnly = true)
    public RecapResponse recap2026() {
        Corpus corpus = loadCorpus();
        RecapResponse published = recapCache.get(() -> RecapCalculator.build(
                corpus.matches,
                corpus.eventsByMatch,
                corpus.lineupsByMatch,
                corpus.analystByMatch,
                corpus.profiles,
                corpus.teams,
                corpus.avatars
        ));
        RecapPersonal personal = personalOf(corpus);
        return new RecapResponse(
                published.year(),
                published.summary(),
                published.attack(),
                published.goalRecords(),
                published.teamRecords(),
                published.matchRecords(),
                published.goalkeepersAndSaves(),
                published.discipline(),
                personal
        );
    }

    private RecapPersonal personalOf(Corpus corpus) {
        UserPrincipal principal = currentPrincipal();
        if (principal == null) {
            return null;
        }
        PlayerProfile profile = playerProfileRepository.findByUserId(principal.getId()).orElse(null);
        if (profile == null) {
            return null;
        }
        return RecapCalculator.personal(
                profile.getId(),
                corpus.matches,
                corpus.eventsByMatch,
                corpus.lineupsByMatch,
                corpus.profiles,
                corpus.teams
        );
    }

    private Corpus loadCorpus() {
        Set<UUID> publicIds = tournamentRepository.findByStatusInOrderByStartDateDescCreatedAtDesc(PUBLIC).stream()
                .map(Tournament::getId)
                .collect(Collectors.toSet());
        List<Match> matches = publicIds.isEmpty()
                ? List.of()
                : matchRepository.findByTournamentIdIn(publicIds).stream()
                .filter(match -> match.getStatus() == MatchStatus.FINISHED)
                .filter(RecapCalculator::inYear)
                .toList();
        if (matches.isEmpty()) {
            return Corpus.empty();
        }
        List<UUID> matchIds = matches.stream().map(Match::getId).toList();
        Map<UUID, List<MatchEvent>> eventsByMatch = matchEventRepository.findByMatchIdInAndVoidedFalse(matchIds).stream()
                .collect(Collectors.groupingBy(MatchEvent::getMatchId));
        Map<UUID, List<MatchLineupPlayer>> lineupsByMatch = lineupPlayerRepository.findByMatchIdIn(matchIds).stream()
                .collect(Collectors.groupingBy(MatchLineupPlayer::getMatchId));
        Map<UUID, MatchAnalystStats> analystByMatch = analystStatsRepository.findByMatchIdIn(matchIds).stream()
                .collect(Collectors.toMap(MatchAnalystStats::getMatchId, row -> row, (a, b) -> a));

        Set<UUID> playerIds = new HashSet<>();
        eventsByMatch.values().forEach(events -> {
            for (MatchEvent event : events) {
                if (event.getPlayerId() != null) {
                    playerIds.add(event.getPlayerId());
                }
                if (event.getSecondaryPlayerId() != null) {
                    playerIds.add(event.getSecondaryPlayerId());
                }
            }
        });
        lineupsByMatch.values().forEach(rows -> rows.forEach(row -> playerIds.add(row.getPlayerId())));
        for (Match match : matches) {
            if (match.getHomeGoalkeeperId() != null) {
                playerIds.add(match.getHomeGoalkeeperId());
            }
            if (match.getAwayGoalkeeperId() != null) {
                playerIds.add(match.getAwayGoalkeeperId());
            }
        }
        Map<UUID, PlayerProfile> profiles = playerIds.isEmpty()
                ? Map.of()
                : playerProfileRepository.findAllById(playerIds).stream()
                .collect(Collectors.toMap(PlayerProfile::getId, profile -> profile, (a, b) -> a));

        Set<UUID> teamIds = new HashSet<>();
        for (Match match : matches) {
            teamIds.add(match.getHomeTeamId());
            teamIds.add(match.getAwayTeamId());
        }
        Map<UUID, Team> teams = teamRepository.findAllById(teamIds).stream()
                .collect(Collectors.toMap(Team::getId, team -> team, (a, b) -> a));

        return new Corpus(matches, eventsByMatch, lineupsByMatch, analystByMatch, profiles, teams, avatars(profiles));
    }

    private Map<UUID, String> avatars(Map<UUID, PlayerProfile> profiles) {
        Map<UUID, String> avatars = new HashMap<>();
        Set<UUID> missingUsers = new HashSet<>();
        for (PlayerProfile profile : profiles.values()) {
            if (profile.getAvatarUrl() != null && !profile.getAvatarUrl().isBlank()) {
                avatars.put(profile.getId(), profile.getAvatarUrl().trim());
            } else if (profile.getUserId() != null) {
                missingUsers.add(profile.getUserId());
            }
        }
        if (missingUsers.isEmpty()) {
            return avatars;
        }
        Map<UUID, String> photos = userRepository.findAllById(missingUsers).stream()
                .filter(user -> user.getPhotoUrl() != null && !user.getPhotoUrl().isBlank())
                .collect(Collectors.toMap(User::getId, user -> user.getPhotoUrl().trim(), (a, b) -> a));
        for (PlayerProfile profile : profiles.values()) {
            if (!avatars.containsKey(profile.getId()) && profile.getUserId() != null) {
                String photo = photos.get(profile.getUserId());
                if (photo != null) {
                    avatars.put(profile.getId(), photo);
                }
            }
        }
        return avatars;
    }

    private static UserPrincipal currentPrincipal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            return null;
        }
        if (authentication.getPrincipal() instanceof UserPrincipal principal) {
            return principal;
        }
        return null;
    }

    private record Corpus(
            List<Match> matches,
            Map<UUID, List<MatchEvent>> eventsByMatch,
            Map<UUID, List<MatchLineupPlayer>> lineupsByMatch,
            Map<UUID, MatchAnalystStats> analystByMatch,
            Map<UUID, PlayerProfile> profiles,
            Map<UUID, Team> teams,
            Map<UUID, String> avatars
    ) {
        static Corpus empty() {
            return new Corpus(List.of(), Map.of(), Map.of(), Map.of(), Map.of(), Map.of(), Map.of());
        }
    }
}
