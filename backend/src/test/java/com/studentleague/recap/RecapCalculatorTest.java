package com.studentleague.recap;

import com.studentleague.matches.domain.ForfeitSide;
import com.studentleague.matches.domain.MatchEventType;
import com.studentleague.matches.domain.MatchStatus;
import com.studentleague.matches.entity.Match;
import com.studentleague.matches.entity.MatchEvent;
import com.studentleague.players.entity.PlayerProfile;
import com.studentleague.recap.dto.RecapResponse;
import com.studentleague.teams.entity.Team;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class RecapCalculatorTest {

    @Test
    void forfeitMatchesStayOutOfGoalRecordsAndGoalsPerMatch() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match open = finished(home, away, 2, 1);
        Match forfeit = finished(home, away, 5, 0);
        forfeit.setForfeit(ForfeitSide.AWAY);

        MatchEvent openGoal = goal(open.getId(), scorer, home, 120, 1);
        MatchEvent forfeitGoal = goal(forfeit.getId(), scorer, home, 30, 1);

        RecapResponse recap = RecapCalculator.build(
                List.of(open, forfeit),
                Map.of(open.getId(), List.of(openGoal), forfeit.getId(), List.of(forfeitGoal)),
                Map.of(),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.summary().matchesPlayed()).isEqualTo(2);
        assertThat(recap.summary().goals()).isEqualTo(3);
        assertThat(recap.summary().goalsPerMatch()).isEqualTo(3.0);
        assertThat(recap.matchRecords().highestScoringMatch().goals()).isEqualTo(3);
        assertThat(recap.goalRecords().fastestGoal().gameTimeSeconds()).isEqualTo(120);
        assertThat(recap.attack().topScorers().getFirst().goals()).isEqualTo(1);
    }

    @Test
    void goalsWithoutPositiveGameTimeStayOutOfTimeRecords() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        Match match = finished(home, away, 2, 0);
        MatchEvent missing = goal(match.getId(), scorer, home, null, 1);
        MatchEvent zero = goal(match.getId(), scorer, home, 0, 1);
        MatchEvent timed = goal(match.getId(), scorer, home, 90, 1);

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(missing, zero, timed)),
                Map.of(),
                Map.of(),
                Map.of(scorer, profile(scorer, "Иван", "Смирнов")),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.goalRecords().fastestGoal().gameTimeSeconds()).isEqualTo(90);
        assertThat(recap.goalRecords().latestGoal().gameTimeSeconds()).isEqualTo(90);
    }

    @Test
    void comebackUsesGoalOrderAndCountsARecoveredDeficit() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID homeScorer = UUID.randomUUID();
        UUID awayScorer = UUID.randomUUID();
        Match match = finished(home, away, 3, 2);
        List<MatchEvent> events = List.of(
                goal(match.getId(), awayScorer, away, 60, 1),
                goal(match.getId(), awayScorer, away, 120, 1),
                goal(match.getId(), homeScorer, home, 400, 1),
                goal(match.getId(), homeScorer, home, 800, 2),
                goal(match.getId(), homeScorer, home, 1200, 2)
        );

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), events),
                Map.of(),
                Map.of(),
                Map.of(
                        homeScorer, profile(homeScorer, "Иван", "Смирнов"),
                        awayScorer, profile(awayScorer, "Пётр", "Орлов")
                ),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.matchRecords().biggestComeback().deficit()).isEqualTo(2);
        assertThat(recap.matchRecords().biggestComeback().teamName()).isEqualTo("Физтех");
        assertThat(recap.matchRecords().biggestComeback().result()).isEqualTo("win");
    }

    @Test
    void duoCountsGoalsWithScorerAndAssister() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        UUID scorer = UUID.randomUUID();
        UUID assister = UUID.randomUUID();
        Match match = finished(home, away, 2, 0);
        MatchEvent first = goal(match.getId(), scorer, home, 80, 1);
        first.setSecondaryPlayerId(assister);
        MatchEvent second = goal(match.getId(), scorer, home, 200, 1);
        second.setSecondaryPlayerId(assister);

        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(match.getId(), List.of(first, second)),
                Map.of(),
                Map.of(),
                Map.of(
                        scorer, profile(scorer, "Иван", "Смирнов"),
                        assister, profile(assister, "Пётр", "Орлов")
                ),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.attack().topDuo().goalsTogether()).isEqualTo(2);
        assertThat(recap.attack().topDuo().scorerName()).isEqualTo("Смирнов Иван");
        assertThat(recap.attack().topDuo().assisterName()).isEqualTo("Орлов Пётр");
        assertThat(recap.attack().topAssister().assists()).isEqualTo(2);
    }

    @Test
    void emptyMetricsBecomeNull() {
        RecapResponse recap = RecapCalculator.build(
                List.of(),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of()
        );

        assertThat(recap.year()).isEqualTo(2026);
        assertThat(recap.summary()).isNull();
        assertThat(recap.attack()).isNull();
        assertThat(recap.goalRecords()).isNull();
        assertThat(recap.teamRecords()).isNull();
        assertThat(recap.matchRecords()).isNull();
        assertThat(recap.goalkeepersAndSaves()).isNull();
        assertThat(recap.discipline()).isNull();
        assertThat(recap.personal()).isNull();
    }

    @Test
    void zeroCleanSheetsAndZeroCardsStayNull() {
        UUID home = UUID.randomUUID();
        UUID away = UUID.randomUUID();
        Match match = finished(home, away, 1, 1);
        RecapResponse recap = RecapCalculator.build(
                List.of(match),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of(home, team(home, "Физтех"), away, team(away, "Юристы")),
                Map.of()
        );

        assertThat(recap.summary().goals()).isEqualTo(2);
        assertThat(recap.goalkeepersAndSaves()).isNull();
        assertThat(recap.discipline()).isNull();
        assertThat(recap.goalRecords()).isNull();
    }

    private static Match finished(UUID home, UUID away, int homeScore, int awayScore) {
        Match match = new Match();
        match.setId(UUID.randomUUID());
        match.setTournamentId(UUID.randomUUID());
        match.setHomeTeamId(home);
        match.setAwayTeamId(away);
        match.setStatus(MatchStatus.FINISHED);
        match.setHomeScore(homeScore);
        match.setAwayScore(awayScore);
        match.setFinishedAt(Instant.parse("2026-09-01T12:00:00Z"));
        match.setForfeit(ForfeitSide.NONE);
        return match;
    }

    private static MatchEvent goal(UUID matchId, UUID playerId, UUID teamId, Integer gameTime, int period) {
        MatchEvent event = new MatchEvent();
        event.setId(UUID.randomUUID());
        event.setMatchId(matchId);
        event.setEventType(MatchEventType.GOAL);
        event.setPlayerId(playerId);
        event.setTeamId(teamId);
        event.setGameTime(gameTime);
        event.setPeriod(period);
        event.setTimestamp(Instant.parse("2026-09-01T12:10:00Z"));
        event.setVoided(false);
        return event;
    }

    private static PlayerProfile profile(UUID id, String first, String last) {
        PlayerProfile profile = new PlayerProfile();
        profile.setId(id);
        profile.setUserId(UUID.randomUUID());
        profile.setFirstName(first);
        profile.setLastName(last);
        return profile;
    }

    private static Team team(UUID id, String name) {
        Team team = new Team();
        team.setId(id);
        team.setName(name);
        return team;
    }
}
